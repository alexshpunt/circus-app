// The pencil below a message of the user opens it in a field. Send takes the session back to before it and sends the new text.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative,reloadNative} = require('./lib/native.cjs');

const LONG = 'Find the slow query in the report of the orders. '.repeat(8).trim();
const PICTURE = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

// Plays the app with one Pi and the history of one session. window.refuses: the reason why Pi does not go back.
function playAgent({LONG,PICTURE}) {
  if (window !== top) return;
  const {webview} = chrome,{postMessage} = webview,SESSION = 'orders';
  const send = message => fromApp({type:'agents',message});
  const text = value => ({type:'text',text:value});
  const turnOf = (n, content, reply, capabilities) => [{sessionUpdate:'user_message',messageId:'u' + n,content},
    {sessionUpdate:'cursor_update',cursorId:'c' + n,anchor:{type:'user_message',messageId:'u' + n,position:'before'},capabilities},
    {sessionUpdate:'agent_message',messageId:'a' + n,content:[text(reply)]}];
  // The host goes on when the page reloads.
  let history = JSON.parse(sessionStorage.getItem('history')) ?? [
    ...turnOf(1,[text('Hello')],'Hi.',null),
    ...turnOf(2,[{type:'image',data:PICTURE,mimeType:'image/png'},text(LONG)],'It is the join.',{rewind:{}}),
    ...turnOf(3,[text('Fix it')],'Done.',null)];
  let session = SESSION;
  const line = (direction, message) => send({op:'line',agent:'pi',session,line:{time:new Date().toISOString(),agent:'pi',direction,message}});
  const update = update => line('from_agent',{method:'session/update',params:{sessionId:session,update}});
  const keep = () => sessionStorage.setItem('history',JSON.stringify(history));
  const answers = {
    // The window has an empty chat too.
    'session/new':() => ({sessionId:'fresh'}),
    'session/close':() => ({}),
    'session/resume'() {
      history.forEach(update);
      update({sessionUpdate:'replay_complete'});
      return {};
    },
    'session/rewind'({cursorId}) {
      history = history.slice(0,history.findIndex(one => one.messageId === cursorId.replace('c','u')));
      keep();
      update({sessionUpdate:'session_rewound',cursorId});
      return {};
    },
    'session/prompt'({prompt,sessionId}) {
      if (sessionId !== session) history = [];
      session = sessionId;
      const turn = turnOf(9,prompt,'I see.',{rewind:{}});
      history.push(...turn);
      keep();
      turn.forEach(update);
      update({sessionUpdate:'state_update',state:'idle'});
      return {messageId:'u9'};
    }
  };
  window.asked = [];
  window.playApp = ({op,id,message}) => {
    if (op === 'join') send({op:'ready',agents:[{id:'pi',name:'Pi',options:[]}],folders:['~'],helpers:[],closed:[]});
    if (op === 'history') send({op,agent:'pi',session,lines:[]});
    if (op === 'page') send({op:'done',id,result:{updates:history,before:null}});
    if (op !== 'send' || !message.id) return;
    const {method,params} = message;
    asked.push({method,params});
    line('to_agent',message);
    if (method === 'session/rewind' && window.refuses) return line('from_agent',{id:message.id,error:{code:-32000,message:window.refuses}});
    line('from_agent',{id:message.id,result:answers[method]?.(params) ?? {}});
  };
  webview.postMessage = message => {
    postMessage(message);
    if (message.type === 'agents') setTimeout(playApp,0,message.message);
  };
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1280,height:850}}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  const start = async () => {
    await page.evaluate(playAgent,{LONG,PICTURE});
    await page.evaluate(() => playApp({op:'join'}));
  };
  const shot = async name => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/edit-${name}.png`});
  const asked = method => page.evaluate(method => asked.filter(one => one.method === method).map(({params}) => params),method);
  try {
    await openNative(page,{agents:true});
    await start();
    await page.evaluate(() => {
      const [frame] = document.querySelectorAll('iframe');
      runner.openStored(frame.contentWindow,{title:'Orders',real:{session:'orders'},state:{harness:'pi',folder:'~'}});
    });
    const app = appOf(page),bubbles = app.locator('#chat .turn>.u-wrap>.bubble:visible'),texts = () => bubbles.allInnerTexts();
    const pencil = n => app.locator('#chat .turn').nth(n).locator('[data-edit]');
    const form = app.locator('.message-edit'),field = form.locator('textarea');
    await app.locator('#chat').getByText('Done.').waitFor();
    const all = await texts();
    assert.equal(all.length,3);

    assert.ok(await pencil(2).isDisabled());
    assert.equal(await pencil(2).getAttribute('title'),'The agent cannot go back to this message');
    assert.equal(await app.locator('.reply-wrap [data-edit]').count(),0,'an answer has no pencil');

    // Escape changes nothing.
    await pencil(1).focus();
    await page.keyboard.press('Enter');
    await field.waitFor();
    assert.equal(await field.inputValue(),LONG);
    assert.equal(await form.locator('.attachments>*').count(),1,'the picture is on the shelf of the field');
    assert.equal(await bubbles.count(),2,'the field stands in the place of the message');
    await shot('light');
    // In a narrow window the side panel takes the place of the chat.
    await app.locator('[title^="Close side panel"]:visible').click();
    await page.setViewportSize({width:420,height:850});
    await form.waitFor();
    await page.waitForTimeout(300);
    await shot('narrow');
    const box = await form.boundingBox(),chat = await app.locator('#chat').boundingBox();
    assert.ok(box.x >= chat.x - 1 && box.x + box.width <= chat.x + chat.width + 1,'the field is in the column');
    await page.setViewportSize({width:1280,height:850});
    await field.fill('Something else');
    await page.keyboard.press('Escape');
    await form.waitFor({state:'detached'});
    assert.deepEqual(await texts(),all);
    assert.ok(await pencil(1).evaluate(el => el === el.ownerDocument.activeElement),'the focus goes back to the pencil');
    assert.deepEqual(await page.evaluate(() => asked.map(({method}) => method).filter(method => /rewind|prompt/.test(method))),[],'the agent got nothing');

    // An agent that refuses leaves the chat and the text as they are.
    await page.evaluate(() => {refuses = 'Pi did not go back'});
    await pencil(1).click();
    assert.equal(await field.inputValue(),LONG,'Escape dropped the change');
    await field.fill('Find the slow page');
    await page.keyboard.press('Enter');
    await form.getByRole('alert').getByText('Pi did not go back').waitFor();
    if (process.env.SHOTS) {
      const paint = theme => Promise.all(page.frames().map(frame => frame.evaluate(theme => {document.documentElement.dataset.theme = theme},theme)));
      const before = await page.evaluate(() => document.documentElement.dataset.theme);
      await paint('ink');
      await shot('refused-dark');
      await paint(before);
    }
    assert.equal(await field.inputValue(),'Find the slow page');
    assert.equal(await app.locator('#chat .turn').count(),3);
    assert.equal((await asked('session/prompt')).length,0);

    // The next try works, here with the mouse.
    await page.evaluate(() => {refuses = undefined});
    await form.getByRole('button',{name:'Send'}).click();
    await app.locator('#chat').getByText('I see.').waitFor();
    assert.deepEqual((await texts()).map(value => value.trim()),['Hello','Find the slow page']);
    assert.equal((await asked('session/rewind')).at(-1).cursorId,'c2');
    const [{prompt}] = await asked('session/prompt');
    assert.deepEqual(prompt.map(({type}) => type),['image','text'],'the picture goes along');
    assert.ok(await pencil(1).isEnabled(),'the new message can change too');
    await shot('sent');

    // Only the new branch is there after a reload.
    await page.waitForTimeout(500);
    await reloadNative(page);
    await start();
    await app.locator('#chat').getByText('I see.').waitFor();
    assert.deepEqual((await texts()).map(value => value.trim()),['Hello','Find the slow page']);

    // The agent marked no place before the first message, so the chat goes on in a new session.
    await pencil(0).click();
    await field.fill('Good morning');
    await page.keyboard.press('Enter');
    await app.locator('#chat').getByText('Hello').waitFor({state:'detached'});
    await app.locator('#chat').getByText('I see.').waitFor();
    assert.deepEqual((await texts()).map(value => value.trim()),['Good morning']);
    assert.deepEqual((await asked('session/prompt')).map(({sessionId}) => sessionId),['fresh']);
    assert.ok((await asked('session/close')).some(({sessionId}) => sessionId === 'orders'),'the old session ends');
    assert.deepEqual(errors,[]);
    console.log('A message of the user can change: the session goes back to before it, and the new text goes out.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
