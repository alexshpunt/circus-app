// The page as the Windows app opens it. The app keeps the saved state between two loads, here the session storage does.
const {readFileSync} = require('node:fs');
const {readFile} = require('node:fs/promises');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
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
    let receive;
    window.messages = [];
    window.chrome ??= {};
    window.chrome.webview = {
      addEventListener(type, fn) {receive = delay ? event => setTimeout(fn,delay,event) : fn;window.fromApp = data => {receive({data})};},
      postMessage(message) {
        messages.push(structuredClone(message));
        window.toHost?.(message);
        if (message.type === 'ready') queueMicrotask(() => receive({data:{
          type:'start', id:55, restore:JSON.parse(sessionStorage.getItem('restore')), ...start,
          session:JSON.parse(sessionStorage.getItem('session')) ?? start.session
        }}));
      }
    };
  },{start,delay:DELAY});
  await page.goto(url);
}
async function reloadNative(page) {
  await page.evaluate(() => {
    sessionStorage.setItem('restore',JSON.stringify(captureSession()));
    // The app gives the page the chat that it saved last.
    const saved = messages.findLast(({type}) => type === 'save');
    if (saved) sessionStorage.setItem('session',JSON.stringify(saved.session));
  });
  await page.reload();
}

module.exports = {appPage,openNative,reloadNative};
