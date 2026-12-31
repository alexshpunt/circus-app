/**
 * Plays the Windows app for the page: chrome.webview with its messages. The states and the checks share it. It runs in the
 * page and uses nothing from outside, because a check sends its source there. start: more fields of the first message.
 * delay: how long each message is on its way, in ms. fromApp(message) sends one to the page, and messages has all that it sent.
 */
function playWindow({start,delay = 0}) {
  if (window !== top && !window.isState) return;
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
  // Inside the real Windows app a frame has a chrome.webview already.
  Object.defineProperty(window,'chrome',{configurable:true,writable:true,value:{...window.chrome,webview:{
    addEventListener(type, fn) {give = fn;window.fromApp = data => send({data:carried(data)});},
    postMessage(message) {
      messages.push(structuredClone(message));
      window.toHost?.(carried(message));
      if (message.type === 'ready') queueMicrotask(() => send({data:{
        type:'start', id:55, restore:JSON.parse(sessionStorage.getItem('restore')), ...start,
        session:JSON.parse(sessionStorage.getItem('session')) ?? start.session
      }}));
    }
  }}});
}

module.exports = playWindow;
