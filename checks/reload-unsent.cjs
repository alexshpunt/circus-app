// The window reloads while the first message of a new chat still waits for its agent. The message is not lost.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative,reloadNative} = require('./lib/native.cjs');

// Plays the app with one Pi. window.holds: the method that Pi does not answer yet.
function playAgent() {
  if (window !== top) return;
  const {webview} = chrome,{postMessage} = webview,SESSION = 'new';
  const send = message => fromApp({type:'agents',message});
  const model = {id:'model',configId:'model',category:'model',type:'select',currentValue:'small',
    options:[{value:'small',name:'Small'},{value:'large',name:'Large'}]};
  // The host goes on when the page reloads.
  const journal = JSON.parse(sessionStorage.getItem('journal') ?? '[]');
  function line(direction, message) {
    const told = {time:new Date().toISOString(),agent:'pi',direction,message};
    journal.push(told);
    sessionStorage.setItem('journal',JSON.stringify(journal));
    send({op:'line',agent:'pi',session:SESSION,line:told});
  }
  window.prompts = () => journal.filter(({message}) => message.method === 'session/prompt').map(({message}) => message.params.prompt);
  function playApp({op,id,message}) {
    if (op === 'join') send({op:'ready',agents:[{id:'pi',name:'Pi',options:[model]}],folders:['~'],helpers:[],closed:[]});
    if (op === 'history') send({op,agent:'pi',session:SESSION,lines:journal,since:journal[0]?.time});
    if (op === 'page') send({op:'done',id,result:{updates:[],before:null}});
    if (op !== 'send' || !message.id || message.method === window.holds) return;
    line('to_agent',message);
    if (message.method === 'session/set_config_option') model.currentValue = message.params.value;
    if (message.method === 'session/resume') line('from_agent',{method:'session/update',params:{sessionId:SESSION,update:{sessionUpdate:'replay_complete'}}});
    line('from_agent',{id:message.id,result:{sessionId:SESSION,configOptions:[model]}});
  }
  webview.postMessage = message => {
    postMessage(message);
    if (message.type === 'agents') setTimeout(playApp,0,message.message);
  };
  window.playApp = playApp;
}

async function openWindow(browser) {
  const page = await browser.newPage({viewport:{width:1100,height:750}}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  // The last launch had another model than Pi starts with, so the new session gets it first.
  await page.addInitScript(() => {
    if (window !== top || localStorage.getItem('circus.last-launch')) return;
    localStorage.setItem('circus.last-launch',JSON.stringify({harness:'pi',folder:'~',model:'large',level:''}));
  });
  await openNative(page,{agents:true});
  const start = async held => {
    await page.evaluate(playAgent);
    await page.evaluate(held => {window.holds = held;playApp({op:'join'})},held);
  };
  return {page,errors,start,input:appOf(page).locator('#input'),bubbles:appOf(page).locator('#chat .bubble:visible')};
}
const asked = method => `messages.some(({message}) => message?.message?.method === '${method}')`;

// held: what Pi does not answer when the window reloads. Returns what the next page shows.
async function reloadDuring(browser, held) {
  const {page,errors,start,input,bubbles} = await openWindow(browser);
  await start(held);
  await input.fill('Find the slow query');
  await input.press('Enter');
  await page.waitForFunction(asked(held));
  await page.waitForTimeout(300);
  await reloadNative(page);
  await start();
  await page.waitForTimeout(1500);
  assert.deepEqual(errors,[]);
  const seen = {field:await input.inputValue(),bubbles:await bubbles.allInnerTexts(),prompts:await page.evaluate(() => prompts().length)};
  await page.close();
  return seen;
}

// A picture exists only in its page, so the window waits with the reload until the agent has it.
async function pictureOnItsWay(browser) {
  const {page,errors,start,input} = await openWindow(browser);
  await start('session/prompt');
  await appOf(page).locator('#composer').evaluate(async target => {
    const canvas = Object.assign(document.createElement('canvas'),{width:40,height:40});
    canvas.getContext('2d').fillRect(0,0,40,40);
    const data = new DataTransfer();
    data.items.add(new File([await new Promise(done => canvas.toBlob(done))],'plan.png',{type:'image/png'}));
    target.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:data}));
  });
  await appOf(page).locator('#shelf .thumbnail').waitFor();
  await input.fill('Build this');
  await input.press('Enter');
  await page.waitForFunction(asked('session/prompt'));
  assert.deepEqual(await page.evaluate(() => captureSession()),{deferred:true},'a reload would lose the picture');
  assert.deepEqual(errors,[]);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  // The agent still starts: the message is a draft again.
  const draft = {field:'Find the slow query',bubbles:[],prompts:0};
  assert.deepEqual(await reloadDuring(browser,'session/new'),draft);
  assert.deepEqual(await reloadDuring(browser,'session/set_config_option'),draft);
  // The agent is there, and the message did not reach it: the next page sends it.
  assert.deepEqual(await reloadDuring(browser,'session/prompt'),{field:'',bubbles:['Find the slow query'],prompts:1});
  await pictureOnItsWay(browser);
  console.log('A message that waits for its agent survives a reload of the window.');
  await browser.close();
})().catch(error => {
  console.error(error);
  process.exit(1);
});
