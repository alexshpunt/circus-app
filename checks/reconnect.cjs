// After a start of the window every awake chat outside the archive connects to its agent again, also when nobody opens it.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {chooseIn} = require('./lib/projects.cjs');
const {openNative,reloadNative} = require('./lib/native.cjs');

const CHATS = ['First','Second','Busy','Asks','Broken','Last','Clicked','Asleep','Archived'];

// Plays the app and an agent. Its host is new after each load, so it knows nothing of the sessions yet.
function playAgent() {
  if (window !== top) return;
  const {webview} = chrome,{postMessage} = webview;
  const send = message => fromApp({type:'agents',message});
  const line = (session, direction, message) =>
    send({op:'line',agent:'pi',session,line:{time:new Date().toISOString(),agent:'pi',direction,message}});
  const text = text => [{type:'text',text}];
  window.resumed = [];
  // After a reload the sessions wait for the check. Before, they open at once.
  let held = sessionStorage.getItem('restore') && [];
  window.release = () => {
    const waiting = held;
    held = undefined;
    for (const open of waiting) open();
  };
  const historyOf = session => [1,2].flatMap(turn => [
    {sessionUpdate:'user_message',messageId:'u'+turn,content:text('Question of '+session)},
    {sessionUpdate:'agent_message',messageId:'a'+turn,content:text('Answer of '+session)}
  ]);
  // Our history knows a session after it was open once.
  const isKnown = !!held;
  function resume(session) {
    const update = update => line(session,'from_agent',{method:'session/update',params:{sessionId:session,update}});
    historyOf(session).forEach(update);
    update({sessionUpdate:'replay_complete'});
    if (['Busy','Asks'].includes(session)) update({sessionUpdate:'state_update',state:'running'});
    if (session === 'Asks') line(session,'from_agent',{id:'ask',method:'session/request_permission',params:{sessionId:session,
      title:'Run a command?',subject:{type:'tool_call',toolCall:{toolCallId:'c1',title:'npm test',kind:'execute'}},options:[{optionId:'yes',name:'Allow',kind:'allow_once'}]}});
  }
  function playApp(message) {
    if (message.op === 'join') send({op:'ready',agents:[{id:'pi',name:'Pi',options:[]}],folders:['~']});
    if (message.op === 'history') send({op:'history',agent:'pi',session:message.session,lines:[]});
    if (message.op === 'page') send({op:'done',id:message.id,result:{updates:isKnown ? historyOf(message.session) : [],before:null}});
    if (message.op !== 'send' || !message.message.id) return;
    const {id,method,params} = message.message;
    const session = params.sessionId ?? 'empty',reply = answer => line(session,'from_agent',{id,...answer});
    line(session,'to_agent',message.message);
    if (method !== 'session/resume') return reply({result:method === 'session/new' ? {sessionId:'empty'} : {}});
    function open() {
      // The second try works.
      if (session === 'Broken' && held !== null && resumed.filter(name => name === session).length === 1) {
        return reply({error:{message:'The session is damaged'}});
      }
      resume(session);
      reply({result:{}});
    }
    resumed.push(session);
    if (held) held.push(open);
    else open();
  }
  webview.postMessage = message => {
    postMessage(message);
    if (message.type === 'agents') setTimeout(playApp,0,message.message);
  };
  window.playApp = playApp;
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1280,height:850}});
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror',error => errors.push(error.message));
  await openNative(page,{agents:true});
  await page.evaluate(playAgent);
  await page.evaluate(() => playApp({op:'join'}));
  const app = appOf(page),row = name => page.locator('#projects #tree .row.topic').filter({has:page.getByText(name,{exact:true})});
  const resumed = () => page.evaluate(() => resumed);
  for (const title of CHATS) {
    await page.evaluate(title => runner.openStored(document.querySelector('iframe').contentWindow,
      {title,real:{session:title},state:{harness:'pi',folder:'~'}}),title);
    await app.locator('#chat .reply',{hasText:'Answer of '+title}).first().waitFor();
  }
  await chooseIn(row('Archived'),'Archive');
  await row('Archived').waitFor({state:'detached'});
  await row('First').locator('.primary').click();
  await app.locator('#input').fill('A draft');
  const isOpening = () => app.locator('#opening').isVisible();

  await page.clock.install();
  await page.addInitScript(playAgent);
  await page.evaluate(() => {
    const {captureSession} = window;
    // The window does not let a chat sleep outside the archive yet.
    window.captureSession = () => {
      const saved = JSON.stringify(captureSession(),(_,value) => value?.name === 'Asleep' ? {...value,awake:false} : value);
      return JSON.parse(saved);
    };
  });
  await reloadNative(page);
  // The chat on the screen goes first. Behind it a few sessions open together, and the others wait for them.
  await page.waitForFunction(() => resumed.length >= 4);
  await page.waitForTimeout(500);
  assert.deepEqual(await resumed(),['First','Second','Busy','Asks']);
  // The history is there before the agent answers, and only the icon says that the agent is on its way.
  assert.ok(!await isOpening());
  assert.ok(await app.locator('#chat .reply',{hasText:'Answer of First'}).first().isVisible());
  assert.ok(await app.locator('#input').isEnabled());
  const mark = app.locator('#chat .now'),moves = () => mark.locator('.harness').evaluate(icon => icon.getAnimations().length > 0);
  assert.equal(await mark.locator('.doing').innerText(),'Connecting to Pi');
  await page.waitForTimeout(500);
  assert.ok(await moves() || await page.waitForTimeout(300).then(moves),'the icon stands still');
  assert.equal(await row('First').and(page.locator('.s-working')).count(),0,'an agent that connects does not work');
  // The user does not wait for the others.
  await row('Clicked').locator('.primary').click();
  await page.waitForFunction(() => resumed.at(-1) === 'Clicked');
  await row('First').locator('.primary').click();

  await page.evaluate(() => release());
  await mark.waitFor({state:'detached'});
  await row('Busy').and(page.locator('.s-working')).waitFor();
  await row('Asks').and(page.locator('.s-needs')).waitFor();
  await page.waitForFunction(() => resumed.length >= 7);
  // The sleeping chat and the archive stay asleep. A session that fails does not stop the next one.
  await page.waitForTimeout(500);
  // The last two open together, so any of them can be the first.
  assert.deepEqual((await resumed()).slice(0,5),['First','Second','Busy','Asks','Clicked']);
  assert.deepEqual((await resumed()).slice(5).sort(),['Broken','Last']);
  assert.equal(await page.locator('#projects .row.topic.unread').count(),0,'a chat that only connected looks like news');
  // The chats behind it leave the screen and the focus alone.
  assert.match(await row('First').getAttribute('class'),/current/);
  assert.equal(await app.locator('#input').inputValue(),'A draft');
  await page.keyboard.type('!');
  assert.equal(await app.locator('#input').inputValue(),'A draft!');

  // The chat is ready when the user comes to it.
  await row('Second').locator('.primary').click();
  assert.ok(await app.locator('#chat .reply',{hasText:'Answer of Second'}).first().isVisible());
  assert.ok(!await isOpening());
  assert.equal((await resumed()).length,7);
  await row('Broken').locator('.primary').click();
  await app.getByText('The session is damaged').waitFor();
  await app.getByRole('button',{name:'Try again'}).click();
  await app.locator('#chat .reply',{hasText:'Answer of Broken'}).first().waitFor();

  // The page of a chat goes when its agent slept and nobody looked at it for a while. A draft and the chat on the screen stay.
  const host = (session, text) => page.evaluate(([session,text]) =>
    fromApp({type:'agents',message:{op:'line',agent:'pi',session,line:{time:new Date().toISOString(),agent:'pi',direction:'host',text}}}),[session,text]);
  const pages = () => page.evaluate(() => [...document.querySelectorAll('iframe')].map(frame => frame.title).sort());
  const count = async () => (await pages()).length,before = await count();
  for (const name of ['First','Second','Last','Broken']) await host(name,'Exited: Circus Core stopped the terminal (session s1)');
  await row('Second').and(page.locator('.asleep')).waitFor();
  await page.clock.fastForward('00:31');
  await page.clock.fastForward('05:00');
  assert.equal(await count(),before,'a page went too early');
  await page.clock.fastForward('06:00');
  await page.waitForTimeout(300);
  assert.equal(await count(),before - 2,'only the pages of Second and Last go');

  // A press shows the chat again, and its agent sleeps on.
  const starts = (await resumed()).length;
  await row('Second').locator('.primary').click();
  await app.locator('#chat .reply',{hasText:'Answer of Second'}).first().waitFor();
  await page.waitForTimeout(300);
  assert.equal((await resumed()).length,starts,'a look at the chat woke its agent');
  // Another program wakes the agent of the chat without a page.
  await page.evaluate(() => fromApp({type:'agents',message:{op:'line',agent:'pi',session:'Last',line:{time:new Date().toISOString(),agent:'pi',
    direction:'from_agent',message:{method:'session/update',params:{sessionId:'Last',update:{sessionUpdate:'state_update',state:'running'}}}}}}));
  await page.waitForFunction(count => resumed.length === count,starts + 1);
  assert.equal((await resumed()).at(-1),'Last');
  await row('First').locator('.primary').click();
  assert.equal(await app.locator('#input').inputValue(),'A draft!');
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('Every awake chat outside the archive connects to its agent after a start of the window, and the page of a sleeping one goes.');
})().catch(error => {console.error(error);process.exit(1)});
