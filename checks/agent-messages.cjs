// A message of another agent is a step of the work and never a bubble of the user. It names the chat that sent it and
// opens that chat.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative,reloadNative} = require('./lib/native.cjs');

const shot = (page,name) => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/agent-messages-${name}.png`});

// Plays the app with the chats Backend and Retry tests. Backend started the other one.
function playAgent() {
  if (window !== top) return;
  const {webview} = chrome,{postMessage} = webview;
  const send = message => fromApp({type:'agents',message});
  const place = session => ({agent:'pi',session});
  const at = minute => ({_meta:{'app.circus/time':`2026-01-01T10:0${minute}:00Z`}});
  const user = (id,minute,text) => ({sessionUpdate:'user_message',messageId:id,content:[{type:'text',text}],...at(minute)});
  const reply = (id,minute,text) => ({sessionUpdate:'agent_message',messageId:id,content:[{type:'text',text}],...at(minute)});
  const call = (id,minute) => ({sessionUpdate:'tool_call_update',toolCallId:id,title:'npm test',kind:'execute',status:'completed',...at(minute)});
  const histories = {
    Backend:[user('u1',0,'Fix the retries'),call('c1',1),
      user('u2',2,'<circus>t8 hit an error: no credit.</circus>'),call('c2',3),reply('a1',4,'I wait for the tests.'),
      user('u3',5,'<circus>t7 finished its turn. Its answer:\nThe **retry tests** pass.\n\n```sh\nnpm test\n```\n\nSee: circus read t7</circus>'),reply('a2',6,'Fixed.')],
    'Retry tests':[user('u1',1,'<circus from="t5 owner">Write tests for the retries.</circus>'),reply('a1',4,'They pass.')]
  };
  const chats = {t5:'Backend',t7:'Retry tests'};
  // The host names a helper after its first message until the agent gives it a title.
  const titleOf = session => session === 'Retry tests' ? '<circus from="t5 owner">Retry tests' : session;
  window.asked = [];
  const line = (session,message,direction = 'from_agent') =>
    send({op:'line',agent:'pi',session,line:{time:new Date().toISOString(),agent:'pi',direction,message}});
  window.ask = (session,message) => line(session,message,'to_agent');
  window.tell = (session,update) => line(session,{method:'session/update',params:{sessionId:session,update}});
  window.startHelper = () => send({op:'ready',agents:[{id:'pi',name:'Pi',options:[]}],folders:['~'],closed:[],
    helpers:[{...place('Retry tests'),folder:'~/app',title:titleOf('Retry tests'),owner:place('Backend'),with_user:false}]});
  function playApp({op,id,session,message,terminal}) {
    if (op === 'join') sessionStorage.getItem('restore') ? startHelper() : send({op:'ready',agents:[{id:'pi',name:'Pi',options:[]}],folders:['~'],helpers:[],closed:[]});
    if (op === 'history') send({op,agent:'pi',session,lines:[]});
    if (op === 'page') send({op:'done',id,result:{updates:histories[session] ?? [],before:null}});
    if (op === 'chat_in') {
      asked.push(terminal);
      if (!chats[terminal]) return send({op:'error',id,message:'The terminal is gone'});
      send({op:'done',id,result:{...place(chats[terminal]),title:titleOf(chats[terminal])}});
    }
    if (op !== 'send' || !message.id) return;
    const chat = message.params.sessionId ?? 'empty';
    if (message.method === 'session/resume') tell(chat,{sessionUpdate:'replay_complete'});
    line(chat,{id:message.id,result:message.method === 'session/new' ? {sessionId:chat} : {}});
  }
  webview.postMessage = message => {
    postMessage(message);
    if (message.type === 'agents') setTimeout(playApp,0,message.message);
  };
  window.playApp = playApp;
}

async function theOwner(page) {
  await openNative(page,{agents:true});
  await page.evaluate(playAgent);
  await page.evaluate(() => playApp({op:'join'}));
  await page.evaluate(() => runner.openStored(document.querySelector('iframe').contentWindow,
    {title:'Backend',real:{session:'Backend'},state:{harness:'pi',folder:'~'}}));
  const app = appOf(page),chat = app.locator('#chat'),woken = chat.locator('.reply>.hc');
  await woken.waitFor();
  assert.deepEqual(await chat.locator('.bubble:visible').allInnerTexts(),['Fix the retries']);
  await page.evaluate(() => startHelper());

  // The one that woke the agent stands before its reply, with one time for both.
  await woken.getByText('Retry tests',{exact:true}).waitFor();
  const summary = woken.locator('summary');
  assert.match((await summary.innerText()).replace(/\s+/g,' '),/Retry tests finished The retry tests pass\. npm test$/);
  assert.equal(await chat.locator('.turn').last().locator('.r-meta').count(),0);
  assert.ok(!(await chat.innerText()).includes('circus read'));
  await shot(page,'owner');

  // During the work it is a step. Nobody knows the chat of this address.
  await chat.locator('.work-group>summary').first().click();
  const during = chat.locator('.work-list .hc');
  assert.match((await during.locator('summary').innerText()).replace(/\s+/g,' '),/t8 failed no credit$/);
  assert.equal(await during.locator('[data-open-sender]').count(),0);
  await shot(page,'work');

  // The keyboard opens it. A button in the text is not a button of the row.
  await summary.focus();
  await page.keyboard.press('Enter');
  const body = woken.locator('.hc-body');
  assert.equal(await body.locator('strong').innerText(),'retry tests');
  await body.locator('pre').hover();
  await body.getByTitle('Copy').first().click();
  assert.ok(await body.isVisible());
  assert.ok(await woken.locator('.argument').isHidden());
  await shot(page,'open');
  await summary.click();

  // A message to the agent at work goes to its steps at once. The core sends it as a request, which the page hears first.
  await page.evaluate(() => {
    const content = [{type:'text',text:'<circus from="t7 x">One more thing</circus>'}];
    tell('Backend',{sessionUpdate:'user_message',messageId:'u4',content:[{type:'text',text:'Go on'}]});
    tell('Backend',{sessionUpdate:'state_update',state:'running'});
    ask('Backend',{id:'circus-terminal/1',method:'session/prompt',params:{sessionId:'Backend',prompt:content,_meta:{'app.circus/delivery':'steer','app.circus/fromCore':true}}});
    tell('Backend',{sessionUpdate:'user_message',messageId:'u5',content});
  });
  await chat.locator('.turn').last().locator('.hc',{hasText:'One more thing'}).waitFor();
  assert.deepEqual(await chat.locator('.bubble:visible').allInnerTexts(),['Fix the retries','Go on']);
  assert.deepEqual(await page.evaluate(() => asked.filter(address => address !== 't5').toSorted()),['t7','t8'],'one question for each address');
  await page.evaluate(() => tell('Backend',{sessionUpdate:'state_update',state:'idle'}));
  return {app,woken};
}

// The agent got its task again with the message of the user, who sees one line and can open it.
async function theTaskAgain(page) {
  await page.evaluate(() => tell('Backend',{sessionUpdate:'user_message',messageId:'u6',content:[{type:'text',text:'And the docs'}],
    _meta:{'app.circus/taskAgain':'# SHO-1 Charge once\n\n## State\nThe retries **pass**.\n\n## Open steps\n1. Send the key'}}));
  await page.evaluate(() => tell('Backend',{sessionUpdate:'agent_message',messageId:'a6',content:[{type:'text',text:'I write them.'}]}));
  const turn = appOf(page).locator('#chat .turn').last(),row = turn.locator('.hc'),summary = row.locator('summary');
  await turn.getByText('I write them.').waitFor();
  assert.equal(await turn.locator('.bubble').innerText(),'And the docs');
  assert.match((await summary.innerText()).replace(/\s+/g,' '),/Got its task again SHO-1 Charge once State/);
  assert.equal(await summary.locator('.sender svg').count(),1);
  await shot(page,'task-again');
  await summary.click();
  assert.equal(await row.locator('.hc-body strong').innerText(),'pass');
  await shot(page,'task-again-open');
  await summary.click();
}

async function theHelper(page,{woken}) {
  await woken.first().hover();
  await woken.first().getByTitle('Go to Retry tests').click();
  const app = appOf(page);
  await app.locator('#chatOrigin button:visible',{hasText:'Backend'}).waitFor();
  const task = app.locator('#chat .hc');
  await task.getByText('Backend',{exact:true}).waitFor();
  assert.match(await task.locator('summary').innerText(),/gave the task/);
  assert.equal(await task.locator('.hc-body').innerText(),'Write tests for the retries.');
  assert.equal(await app.locator('#chat .bubble:visible').count(),0);
  assert.equal(await app.locator('#chat .acts:visible').count(),1,'only the reply has buttons below it');
  await shot(page,'helper');
}

// The row keeps its parts on one line in a narrow window.
async function narrow(page) {
  await page.setViewportSize({width:420,height:800});
  const summary = appOf(page).locator('#chat .hc>summary').first();
  const {row,parts} = await summary.evaluate(summary => {
    const box = element => element.getBoundingClientRect();
    return {row:box(summary),parts:[...summary.querySelectorAll('time,strong,.word')].map(box)};
  });
  await shot(page,'narrow');
  for (const part of parts) assert.ok(part.left >= row.left && part.right <= row.right && row.height < 36,JSON.stringify({row,parts}));
  await page.setViewportSize({width:1280,height:900});
}

// The host does not know the helper any more. The chat remembers its name.
async function remembered(page) {
  await page.addInitScript(playAgent);
  await reloadNative(page);
  const task = appOf(page).locator('#chat .hc');
  await task.getByText('Backend',{exact:true}).waitFor();
  assert.ok(!await page.evaluate(() => asked.includes('t5')));
}

(async () => {
  const browser = await chromium.launch(),errors = [];
  try {
    const page = await browser.newPage({viewport:{width:1280,height:900}});
    page.setDefaultTimeout(8000);
    page.on('pageerror',error => errors.push(error.stack ?? error.message));
    const owner = await theOwner(page);
    await theTaskAgain(page);
    await theHelper(page,owner);
    await narrow(page);
    await remembered(page);
    assert.deepEqual(errors,[]);
    console.log('A message of another agent is a step with the name of its chat, and leads there.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
