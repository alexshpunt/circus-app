// A long chat with an agent opens at its end. Older turns load on the way up, and what the reader sees
// stays in its place.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {openView} = require('./lib/panel.cjs');
const {openNative} = require('./lib/native.cjs');

const SESSION = 'long',TURNS = 30,PART = 10;

// Plays the app and an agent that has a conversation of 30 turns.
function playAgent({SESSION,TURNS,PART}) {
  const text = text => [{type:'text',text}];
  const paragraphs = Array.from({length:12},(_,n) => `Paragraph ${n}.`).join('\n\n');
  const timeOf = (turn, second) => new Date(Date.UTC(2026,0,5,9,turn,second)).toISOString();
  const turnOf = turn => [
    {sessionUpdate:'user_message',messageId:`u${turn}`,content:text(`Question ${turn}`)},
    {sessionUpdate:'tool_call_update',toolCallId:`t${turn}`,title:'read',kind:'read',status:'completed',
      rawInput:{path:`file-${turn}.txt`},content:[{type:'content',content:text(`Content ${turn}`)[0]}]},
    {sessionUpdate:'agent_message',messageId:`a${turn}`,content:text(`Answer ${turn}\n\n${paragraphs}`)}
  ].map((update,second) => ({...update,_meta:{'app.circus/time':timeOf(turn,second)}}));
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
  window.asked = [];
  window.playApp = message => {
    if (message.op === 'join') send({op:'ready',agents:[{id:'pi',name:'Pi',options:[]}],folders:['~']});
    if (message.op === 'history') send({op:'history',agent:'pi',session:SESSION,lines:[]});
    if (message.op === 'page') {
      asked.push({before:message.before});
      send({op:'done',id:message.id,result:partBefore(message.before ? Number(message.before.match(/\d+$/)[0]) : TURNS)});
    }
    if (message.op !== 'send') return;
    const {id,method,params} = message.message;
    asked.push({method});
    line('to_agent',message.message);
    line('from_agent',{id,result:answers[method](params)});
  };
  window.restartHost = () => send({op:'restarted'});
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1280,height:850}});
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror',error => errors.push(error.message));
  await openNative(page,{agents:true});
  await page.evaluate(playAgent,{SESSION,TURNS,PART});
  await page.evaluate(() => {
    const {webview} = chrome,{postMessage} = webview;
    webview.postMessage = message => {
      postMessage(message);
      if (message.type === 'agents') setTimeout(playApp,0,message.message);
    };
    playApp({op:'join'});
    const [frame] = document.querySelectorAll('iframe');
    runner.openStored(frame.contentWindow,{title:'Long chat',real:{session:'long'},state:{harness:'pi',folder:'~'}});
  });
  const chat = await frameWith(page,'Question 29');
  // The browser gives no innerText of a turn that it does not draw.
  const questions = async () => (await chat.locator('#chat .turn .u-wrap').allTextContents()).map(text => text.trim());
  const numbers = (from, to) => Array.from({length:to - from},(_,n) => `Question ${from + n}`);
  const olderRequests = () => page.evaluate(() => asked.filter(({before}) => before).length);
  const has = count => chat.waitForFunction(count => document.querySelectorAll('#chat .turn').length === count,count);

  assert.deepEqual(await questions(),numbers(20,30));
  assert.equal(await olderRequests(),0,'the older turns wait until the reader comes near');
  // The history comes after the chat has its size, and the empty composer still keeps to the column of the text.
  const [column,composer] = await Promise.all(['#chat .u-wrap','#composer'].map(async part => {
    const {x,width} = await chat.locator(part).first().boundingBox();
    return [x,x + width].map(Math.round);
  }));
  assert.deepEqual(composer,column,'the composer left the column of the chat');

  // The reader opens the work of a turn and reads further up.
  const work = turn => chat.locator('#chat .turn').filter({hasText:new RegExp(`Question ${turn}\\b`)}).locator('.work-group');
  await work(26).locator('summary').first().click();
  // The opened work moves into the view for a moment.
  await page.waitForTimeout(400);
  const before = await chat.evaluate(async () => {
    const column = document.querySelector('#chat');
    const row = window.seen = column.children[1];
    column.follow = false;
    column.scrollTop = row.offsetTop - 40;
    await new Promise(requestAnimationFrame);
    return row.getBoundingClientRect().top;
  });
  await has(20);
  await page.waitForTimeout(200);
  const after = await chat.evaluate(() => ({top:seen.getBoundingClientRect().top,same:document.querySelector('#chat').children[11] === seen}));
  assert.ok(Math.abs(after.top - before) <= 1,`the chat moved from ${before} to ${after.top}`);
  assert.ok(after.same,'the turn that the reader sees was drawn again');
  assert.equal(await work(26).first().getAttribute('open'),'');
  assert.deepEqual(await questions(),numbers(10,30));
  // History opens after the older turns came, and has all of them.
  await openView(chat,'History');
  const history = await chat.locator('#activity .a-turn').evaluateAll(rows => rows.map(row => row.textContent.match(/file-(\d+)/)?.[1]));
  assert.deepEqual(history,numbers(10,30).map(question => question.match(/\d+/)[0]));

  // The work of an older turn opens while the next part comes, and stays in the view.
  await work(12).locator('summary').first().click();
  await has(30);
  await page.waitForTimeout(400);
  const [view,opened] = await Promise.all([chat.locator('#chat'),work(12).first()].map(part => part.boundingBox()));
  assert.ok(opened.y >= view.y && opened.y < view.y + view.height,'the opened work left the view');
  await work(12).locator('.call summary').first().click();
  assert.equal(await work(12).locator('.call').first().getAttribute('open'),'');

  assert.deepEqual(await questions(),numbers(0,30));
  await chat.evaluate(() => {document.querySelector('#chat').scrollTop = 0;});
  await page.waitForTimeout(200);
  assert.equal(await olderRequests(),2,'there is nothing before the first turn');

  // The next host tells only the end again. The reader further up sees no difference.
  const seen = await chat.evaluate(async () => {
    const column = document.querySelector('#chat'),row = window.seen = column.children[12];
    column.follow = false;
    column.scrollTop = row.offsetTop - 40;
    await new Promise(requestAnimationFrame);
    window.counts = new Set();
    new MutationObserver(() => counts.add(column.childElementCount)).observe(column,{childList:true,subtree:true});
    return row.getBoundingClientRect().top;
  });
  await page.evaluate(() => restartHost());
  await page.waitForFunction(() => asked.filter(({method}) => method === 'session/resume').length === 2);
  await page.waitForTimeout(400);
  const kept = await chat.evaluate(() => ({top:seen.getBoundingClientRect().top,same:document.querySelector('#chat').children[12] === seen,counts:[...counts]}));
  assert.ok(Math.abs(kept.top - seen) <= 1,`the chat moved from ${seen} to ${kept.top}`);
  assert.ok(kept.same && kept.counts.every(count => count === 30),'the chat was drawn again');
  assert.deepEqual(await questions(),numbers(0,30));
  assert.equal(await work(26).first().getAttribute('open'),'');
  assert.equal(await work(22).first().getAttribute('open'),null);

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('Older turns load on the way up and do not move the chat.');
})().catch(error => {console.error(error);process.exit(1)});

async function frameWith(page, text) {
  for (const end = Date.now() + 8000; Date.now() < end; await page.waitForTimeout(50)) {
    for (const frame of page.frames()) {
      if (await frame.evaluate(text => document.querySelector('#chat')?.textContent.includes(text),text).catch(() => false)) return frame;
    }
  }
  throw new Error(`No chat shows "${text}"`);
}
