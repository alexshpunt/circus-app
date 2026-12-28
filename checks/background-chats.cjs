// Many agents can work at the same time: the chats behind the one on the screen cost next to nothing, and each of them shows
// all that its agent did as soon as the user opens it.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const FOLDER = '/home/ada/shop',time = new Date().toISOString();
const DRAWING = 100; // ms, longer than the pause between two drawings of a chat
const ACTS = 4500; // ms, longer than two motions of an icon, one after the other
const talk = name => [{from_user:true,text:`Hello ${name}`,time},{from_user:false,text:`I am ${name}.`,time}];

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1400,height:900}}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  await openWithDisks(page,{talks:{baker:talk('Baker'),miller:talk('Miller')},disks:{'':createDisk(FOLDER,{})}});
  const open = (title,session) => openChat(page,{title,session,folder:FOLDER});
  const tell = (session,...updates) => page.evaluate(({session,updates}) => updates.forEach(update => tell(session,update)),{session,updates});
  const message = (messageId,text) => ({sessionUpdate:'user_message',messageId,content:[{type:'text',text}]});
  const answer = (messageId,text) => ({sessionUpdate:'agent_message',messageId,content:[{type:'text',text}]});
  const step = (toolCallId,status) => ({sessionUpdate:'tool_call_update',toolCallId,title:`Read ${toolCallId}`,kind:'read',status,rawInput:{path:`${toolCallId}.js`}});
  const state = state => ({sessionUpdate:'state_update',state,...(state === 'idle' && {stopReason:'end_turn'})});
  const settle = () => page.waitForTimeout(3 * DRAWING);

  /** The frame of the chat with this agent, also when it is behind another one. */
  async function chatOf(name) {
    for (const end = Date.now() + 8000; Date.now() < end; await page.waitForTimeout(50)) {
      for (const frame of page.frames()) if (await frame.locator('#chat',{hasText:`I am ${name}.`}).count()) return frame;
    }
    throw new Error(`No chat with ${name}`);
  }
  async function start(name,session) {
    await open(name,session);
    const chat = await chatOf(name);
    await tell(session,message('u1','Work'),state('running'),step('first','in_progress'));
    await chat.locator('.now .harness').waitFor();
    return chat;
  }
  /** How many times the chat changes while this happens. */
  async function drawingsOf(chat,work) {
    await chat.evaluate(() => {
      window.drawings = 0;
      window.watcher = new MutationObserver(() => {drawings++});
      for (const id of ['chat','activity']) watcher.observe(document.getElementById(id),{subtree:true,childList:true,characterData:true,attributes:true});
    });
    await work();
    await settle();
    return chat.evaluate(() => {
      watcher.disconnect();
      return drawings;
    });
  }
  const motionsOf = chat => chat.locator('.now .harness').evaluateAll(icons => icons.map(icon => icon.getAnimations().length));

  // Two motions of one icon make the browser draw the whole page for each frame.
  async function checkMotions(chat, most, place) {
    const counts = [0];
    for (const end = Date.now() + ACTS; Date.now() < end; await page.waitForTimeout(50)) counts.push(...await motionsOf(chat));
    assert(Math.max(...counts) <= most,`the icon in the chat ${place} has ${Math.max(...counts)} motions`);
  }

  const baker = await start('Baker','baker');
  await checkMotions(baker,1,'in front');
  const miller = await start('Miller','miller');
  await checkMotions(baker,0,'behind');

  const behind = await drawingsOf(baker,async () => {
    await tell('baker',step('first','completed'),step('second','in_progress'));
    await settle();
    await tell('baker',step('second','completed'),answer('a1','The first is ready.'),message('u2','And now?'),step('third','completed'));
    await settle();
    await tell('baker',answer('a2','The second is ready.'),message('u3','Go on'),answer('a3','The third begins.'));
  });
  assert.equal(behind,0,'a chat behind another one draws the steps of its agent');

  // The first picture of the chat has all the work.
  const shown = await baker.evaluate(() => new Promise(resolve => {
    new MutationObserver((_,watcher) => {
      if (frameElement.hidden) return;
      watcher.disconnect();
      requestAnimationFrame(() => resolve(document.querySelector('#chat').textContent));
    }).observe(frameElement,{attributes:true,attributeFilter:['hidden']});
    top.runner.openStored(top.document.querySelector('iframe').contentWindow,{title:'Baker',real:{session:'baker'},state:{harness:'pi'}});
  }));
  for (const text of ['The first is ready.','And now?','The second is ready.','Go on','The third begins.']) assert(shown.includes(text),`the opened chat does not show "${text}" at once`);
  assert(await drawingsOf(baker,() => tell('baker',answer('a4','Here again.'))) > 0,'the chat in front does not draw');

  // The other agent stops while its chat is behind.
  await tell('miller',step('first','completed'),answer('a1','The flour is ready.'),state('idle'));
  await miller.locator('.response',{hasText:'The flour is ready.'}).waitFor({state:'attached'});
  assert.equal(await miller.locator('.now .harness').count(),0,'a chat behind another one still works after the end');
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The chats behind the one on the screen rest while their agents work.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
