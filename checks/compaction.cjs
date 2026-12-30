// A compaction shows what the agent tells about it: the reason, the size before it and the way to the first
// message that stays. What the agent does not tell has no place.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {openNative} = require('./lib/native.cjs');

const SESSION = 'compacted',TURNS = 30,PART = 10;
const shoot = (page, name) => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/compaction-${name}.png`});

// Plays the app and an agent that has a conversation of 30 turns with four compactions.
function playAgent({SESSION,TURNS,PART}) {
  const text = text => [{type:'text',text}];
  const paragraphs = Array.from({length:8},(_,n) => `Paragraph ${n}.`).join('\n\n');
  const timeOf = (turn, second) => new Date(Date.UTC(2026,0,5,9,turn,second)).toISOString();
  const compacted = (compactionId, facts = {}) => ({sessionUpdate:'compaction_update',compactionId,status:'completed',summary:text('## Goal\n\nKeep the drafts.'),_meta:facts});
  const compactions = {
    26:compacted('far',{'app.circus/tokensBefore':182340,'app.circus/firstKept':'u5'}),
    27:compacted('step',{'app.circus/tokensBefore':90100,'app.circus/firstKept':'t24'}),
    28:compacted('silent'),
    29:compacted('lost',{'app.circus/firstKept':'u99'})
  };
  const turnOf = turn => [
    {sessionUpdate:'user_message',messageId:`u${turn}`,content:text(`Question ${turn}`)},
    {sessionUpdate:'tool_call_update',toolCallId:`t${turn}`,title:'read',kind:'read',status:'completed',
      rawInput:{path:`file-${turn}.txt`},content:[{type:'content',content:text(`Content ${turn}`)[0]}]},
    {sessionUpdate:'agent_message',messageId:`a${turn}`,content:text(`Answer ${turn}\n\n${paragraphs}`)},
    ...compactions[turn] ? [compactions[turn]] : []
  ].map((update,second) => ({...update,_meta:{...update._meta,'app.circus/time':timeOf(turn,second)}}));
  const partBefore = end => {
    const start = Math.max(0,end - PART);
    const updates = Array.from({length:end - start},(_,n) => turnOf(start + n)).flat();
    return {updates,before:start ? `messageId/u${start}` : null};
  };

  const send = message => fromApp({type:'agents',message});
  const line = (direction, message) => send({op:'line',agent:'pi',session:SESSION,line:{time:new Date().toISOString(),agent:'pi',direction,message}});
  const update = update => line('from_agent',{method:'session/update',params:{sessionId:SESSION,update}});
  const answers = {
    // The window has an empty chat too.
    'session/new':() => ({sessionId:'empty'}),
    'session/close':() => ({}),
    'session/resume'() {
      const {updates,before} = partBefore(TURNS);
      updates.forEach(update);
      update({sessionUpdate:'replay_complete',_meta:{'app.circus/history':{before}}});
      return {};
    }
  };
  window.compact = (compactionId, fields, facts) => update({sessionUpdate:'compaction_update',compactionId,...fields,...facts && {_meta:facts}});
  window.playApp = message => {
    if (message.op === 'join') send({op:'ready',agents:[{id:'pi',name:'Pi',options:[]}],folders:['~']});
    if (message.op === 'history') send({op:'history',agent:'pi',session:SESSION,lines:[]});
    if (message.op === 'page') send({op:'done',id:message.id,result:partBefore(message.before ? Number(message.before.match(/\d+$/)[0]) : TURNS)});
    if (message.op !== 'send') return;
    const {id,method,params} = message.message;
    line('to_agent',message.message);
    line('from_agent',{id,result:answers[method](params)});
  };
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const errors = [];
  const open = async () => {
    const page = await browser.newPage({viewport:{width:1280,height:850}});
    page.setDefaultTimeout(8000);
    page.on('pageerror',error => errors.push(error.message));
    // The mark of a jump lasts a moment, so the page remembers it.
    await page.addInitScript(() => {
      const {animate} = Element.prototype;
      Element.prototype.animate = function(...args) {this.wasLit = true;return animate.apply(this,args)};
    });
    return page;
  };
  const page = await open();
  await openNative(page,{agents:true});
  await page.evaluate(playAgent,{SESSION,TURNS,PART});
  await page.evaluate(session => {
    const {webview} = chrome,{postMessage} = webview;
    webview.postMessage = message => {
      postMessage(message);
      if (message.type === 'agents') setTimeout(playApp,0,message.message);
    };
    playApp({op:'join'});
    const [frame] = document.querySelectorAll('iframe');
    runner.openStored(frame.contentWindow,{title:'Compacted chat',real:{session},state:{harness:'pi',folder:'~'}});
  },SESSION);
  const chat = await frameWith(page,'Question 29');
  const row = question => chat.locator('#chat .turn').filter({has:chat.locator('.u-wrap',{hasText:new RegExp(`^\\s*Question ${question}\\b`)})});
  const divider = question => row(question).locator('details.compact');
  const label = async question => (await divider(question).locator('.compact-label').innerText()).replace(/\s+/g,' ').trim();
  const jump = question => divider(question).locator('[data-kept]');

  // The size stands in the divider. An agent that tells nothing leaves no gap, no button and no word.
  assert.match(await label(26),/^Context compacted · 182,340 tokens summarized · \d\d:\d\d:\d\d$/);
  assert.match(await label(28),/^Context compacted · \d\d:\d\d:\d\d$/);
  assert.equal(await jump(28).count(),0);
  assert.equal(await jump(26).getAttribute('title'),'Go to first kept message');

  // The first message that stays is a step in folded work.
  await jump(27).click();
  await isShown(row(24).locator('.call').first(),'the kept step');
  assert.equal(await divider(27).getAttribute('open'),null,'the button opened the summary');

  // It can be in a part of the chat that is not here yet. The keyboard leads there too, also in a narrow window.
  await page.setViewportSize({width:560,height:760});
  assert.equal(await row(5).count(),0);
  await jump(26).focus();
  await shoot(page,'divider-narrow');
  await page.keyboard.press('Enter');
  await isShown(row(5).locator('.u-wrap'),'the kept message');
  assert.equal(await divider(26).getAttribute('open'),null,'the key opened the summary');
  await shoot(page,'kept-narrow');
  await page.setViewportSize({width:1280,height:850});

  // A rewound chat can lack it.
  await jump(29).click();
  await chat.getByText('This place is not in the chat any more.').waitFor();

  // The row of a running compaction says who started it.
  const running = chat.locator('.compact-run');
  const told = {manual:'/compact',threshold:'Auto · context threshold',overflow:'Context overflow',none:''};
  for (const [reason,words] of Object.entries(told)) {
    const facts = reason === 'none' ? undefined : {'app.circus/compactionReason':reason};
    await page.evaluate(([id,facts]) => compact(id,{status:'in_progress'},facts),[reason,facts]);
    await running.waitFor();
    assert.equal(await running.locator('.compact-detail>span').innerText(),words);
    await running.scrollIntoViewIfNeeded();
    await shoot(page,'running-'+reason);
    const size = reason === 'none' ? undefined : {'app.circus/tokensBefore':64000};
    await page.evaluate(([id,size]) => compact(id,{status:'completed',summary:[{type:'text',text:'## Goal'}]},size),[reason,size]);
    await running.waitFor({state:'detached'});
  }
  // The agent names the message only after the end. The opened summary stays open, and the button comes.
  const last = divider(29).nth(1);
  assert.equal(await divider(29).count(),5);
  await last.locator('summary').click();
  assert.equal(await last.locator('[data-kept]').count(),0);
  await page.evaluate(() => compact('manual',{},{'app.circus/firstKept':'u28'}));
  await last.locator('[data-kept]').waitFor();
  assert.equal(await last.getAttribute('open'),'');
  await shoot(page,'divider');
  await last.locator('[data-kept]').click();
  await isShown(row(28).locator('.u-wrap'),'the message that came late');
  assert.doesNotMatch(await chat.locator('#chat').innerText(),/undefined|null/);

  // A sample names the turn by its number.
  const sample = await open();
  await sample.goto(pathToFileURL('prototype.html')+'#compact-history');
  const demo = await frameWith(sample,'How do I get back to that draft?');
  await demo.locator('#chat [data-kept]').click();
  await isShown(demo.locator('#chat .u-wrap').first(),'the kept message of the sample');

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('A compaction shows its reason, its size and the way to the first kept message.');
})().catch(error => {console.error(error);process.exit(1)});

// Waits until a jump led there: it is in the view and lit up.
async function isShown(target, name) {
  await target.waitFor();
  const handle = await target.elementHandle();
  const frame = await handle.ownerFrame();
  await frame.waitForFunction(el => {
    const box = el.getBoundingClientRect(),area = el.closest('.col').getBoundingClientRect();
    return el.wasLit && box.top >= area.top - 1 && box.top < area.bottom - 20;
  },handle).catch(() => {throw new Error(`The jump did not lead to ${name}`)});
}
async function frameWith(page, text) {
  for (const end = Date.now() + 8000; Date.now() < end; await page.waitForTimeout(50)) {
    for (const frame of page.frames()) {
      if (await frame.evaluate(text => document.querySelector('#chat')?.textContent.includes(text),text).catch(() => false)) return frame;
    }
  }
  throw new Error(`No chat shows "${text}"`);
}
