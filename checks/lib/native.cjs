// The page as the Windows app opens it. The app keeps the saved state between two loads, here the session storage does.
const {readFileSync} = require('node:fs');
const {readFile} = require('node:fs/promises');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {followOperations,checkOperations} = require('./operations.cjs');
const url = 'https://runner.invalid/';

/** How long each message of the host is on its way to the page, in ms. See --delay of run.mjs. */
const DELAY = Number(process.env.CHECKS_DELAY ?? 0);

async function appPage() {
  const {assembleApp} = await import(pathToFileURL(path.resolve('src/assemble.mjs')).href);
  return assembleApp(file => readFileSync(path.join('src',file),'utf8'));
}
// start: more fields of the first message from the app. change(html): returns another text of the page.
// With `agents` this is the page of the app, false for a computer without WSL. Otherwise it is the prototype.
async function openNative(page, start = {}, change = html => html) {
  const body = await change(await ('agents' in start ? appPage() : readFile('prototype.html','utf8')));
  await page.route(url,route => route.fulfill({body,contentType:'text/html; charset=utf-8'}));
  await page.addInitScript(({start,delay}) => {
    if (window !== top) return;
    let give;
    // The page has the answer of the app to its `ready`.
    const receive = event => {
      give(event);
      if (event.data.type === 'start') window.hasStarted = true;
    };
    // With a delay the answer is a promise, so page.evaluate(() => fromApp(…)) goes on when the message is there.
    const send = event => delay ? new Promise(done => setTimeout(() => {receive(event);done();},delay)) : receive(event);
    // WebView2 gives an object with its keys in the order of the alphabet, in both directions.
    const carried = value => Array.isArray(value) ? value.map(carried) : value && typeof value === 'object'
      ? Object.fromEntries(Object.keys(value).sort().map(key => [key,carried(value[key])])) : value;
    window.messages = [];
    window.chrome ??= {};
    window.chrome.webview = {
      addEventListener(type, fn) {give = fn;window.fromApp = data => send({data:carried(data)});},
      postMessage(message) {
        messages.push(structuredClone(message));
        window.toHost?.(carried(message));
        if (message.type === 'ready') queueMicrotask(() => send({data:{
          type:'start', id:55, restore:JSON.parse(sessionStorage.getItem('restore')), ...start,
          session:JSON.parse(sessionStorage.getItem('session')) ?? start.session
        }}));
      }
    };
  },{start,delay:DELAY});
  await page.goto(url);
  await started(page);
}
/**
 * Waits until the page has the first message of the app and the chat that comes with it is loaded. Without a delay the
 * page loads both before its own load ends. Before that a user has nothing to press.
 */
async function started(page) {
  await page.waitForFunction(() => window.hasStarted && [...document.querySelectorAll('iframe')].some(frame => frame.openStored));
  await followOperations(page);
}
/** typed: the user types this text right before it, so no operation can be compared before. */
async function reloadNative(page, typed) {
  if (typed === undefined) await checkOperations(page);
  await page.evaluate(typed => {
    if (typed !== undefined) {
      const {document,Event} = [...frames].find(([frame]) => frame.offsetParent)[0].contentWindow,input = document.getElementById('input');
      input.value = typed;
      input.dispatchEvent(new Event('input',{bubbles:true}));
    }
    sessionStorage.setItem('restore',JSON.stringify(captureSession()));
    // The app gives the page the chat that it saved last.
    const saved = messages.findLast(({type}) => type === 'save');
    if (saved) sessionStorage.setItem('session',JSON.stringify(saved.session));
  },typed);
  await reload(page);
}
/** Loads the page again without a saved state. */
async function reload(page) {
  await page.reload();
  await started(page);
}

module.exports = {appPage,openNative,reloadNative,reload};
