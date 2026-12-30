// Opens a chat with extensions, with an app and an agent that the check plays.
const {appOf} = require('./app.cjs');
const {openNative} = require('./native.cjs');

// entries: [[type, data]] that the session has already. The page gets window.sent, the data of chat.send, and
// window.store(type, data), which stores more in the session.
// While window.fails has a text, the agent refuses each message with it.
function playAgent({extensions,entries,reply}) {
  if (window !== top) return;
  const {webview} = chrome,{postMessage} = webview;
  const send = message => fromApp({type:'agents',message});
  const line = (direction, message) =>
    send({op:'line',agent:'pi',session:'One',line:{time:new Date().toISOString(),agent:'pi',direction,message}});
  let count = 0;
  const entry = ([customType,data]) => ({type:'custom',id:'e' + count++,customType,data});
  const stored = entries.map(entry);
  let settings = JSON.parse(sessionStorage.getItem('settings')) ?? {summaries:{enabled:false,prompt:null,agents:{}},extensions_off:[]};
  window.sent = [];
  const introduce = () => send({op:'ready',agents:[{id:'pi',name:'Pi',options:[]}],folders:['~'],settings,extensions});
  window.store = (type, data) =>
    line('from_agent',{method:'_app.circus/entries',params:{sessionId:'One',entries:[entry([type,data])]}});
  const text = text => [{type:'text',text}];
  const updates = [{sessionUpdate:'user_message',messageId:'u',content:text('Question')},{sessionUpdate:'agent_message',messageId:'a',content:text(reply)}];
  const update = update => line('from_agent',{method:'session/update',params:{sessionId:'One',update}});
  function playApp(message) {
    if (message.op === 'join') introduce();
    if (message.op === 'history') send({op:'history',agent:'pi',session:'One',lines:[]});
    if (message.op === 'page') send({op:'done',id:message.id,result:{updates,before:null,entries:stored}});
    if (message.op === 'change_settings') {
      settings = message.settings;
      sessionStorage.setItem('settings',JSON.stringify(settings));
      send({op:'done',id:message.id});
      introduce();
    }
    if (message.op !== 'send' || !message.message.id) return;
    const {id,method,params} = message.message;
    // The chat shows the message before the failure comes.
    if (window.fails) return setTimeout(message => line('from_agent',{id,error:{code:-32603,message}}),300,window.fails);
    line('to_agent',message.message);
    if (['_app.circus/session/send','session/prompt'].includes(method)) sent.push(params);
    if (method === 'session/resume') [...updates,{sessionUpdate:'replay_complete'}].forEach(update);
    if (method === 'session/prompt') update({sessionUpdate:'user_message',messageId:'p' + sent.length,content:params.prompt});
    line('from_agent',{id,result:{}});
  }
  webview.postMessage = message => {
    postMessage(message);
    if (message.type === 'agents') setTimeout(playApp,0,message.message);
  };
  window.playApp = playApp;
}

/**
 * extensions: {name: title}, or {name: {title, window: true}} for one that also has window.js. readFile(name, path): the text of a file of an extension. reply: the answer of the agent in
 * the first turn. Returns the frame of the chat.
 * It plays again after a reload of the page. start, change: see openNative().
 */
async function openWithExtensions(page, {extensions,entries,readFile,reply = 'Reply',start,change}) {
  await page.route('https://runner.invalid/extensions/**',route => {
    const [,,name,,...path] = new URL(route.request().url()).pathname.split('/');
    return route.fulfill({body:readFile(name,path.join('/')),contentType:'text/javascript'});
  });
  const played = {entries,reply,extensions:Object.entries(extensions)
    .map(([name,facts]) => ({name,title:facts.title ?? facts,scripts:[`/extensions/${name}/v1/index.js`],
      ...(facts.window && {window:`/extensions/${name}/v1/window.js`})}))};
  await openNative(page,{agents:true,...start},change);
  await page.evaluate(playAgent,played);
  await page.evaluate(() => playApp({op:'join'}));
  await page.evaluate(() => runner.openStored(document.querySelector('iframe').contentWindow,
    {title:'One',real:{session:'One'},state:{harness:'pi',folder:'~'}}));
  await page.addInitScript(playAgent,played);
  return appOf(page);
}

module.exports = {openWithExtensions};
