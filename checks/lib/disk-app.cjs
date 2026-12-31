// Plays the app, an agent and the disks of its machines, so a check can show a real chat with real files.
const {openNative,reload} = require('./native.cjs');

const PART_BYTES = 1024 * 1024;
const KEPT = '/home/ada/.local/state/circus/attachments/';

/** The files of one machine. `files` has the path in `folder` and the bytes or the text of each file. */
function createDisk(folder,files) {
  const disk = new Map(Object.entries(files).map(([path,content]) => [path,{bytes:Buffer.from(content),modified:1}]));
  const inside = path => path.replace(folder + '/','').replace(/^\.(\/|$)/,'');
  const isFolder = path => !path || path === folder || [...disk.keys()].some(name => name.startsWith(path + '/'));
  const whole = path => path.startsWith('/') ? path : path ? `${folder}/${path}` : folder;

  const actions = {
    look({path}) {
      const own = inside(path),file = disk.get(own);
      if (file) return {kind:'file',path:whole(own),size:file.bytes.length,modified:file.modified};
      if (!isFolder(own)) return null;
      const under = own && own !== folder ? own + '/' : '',entries = new Map();
      for (const name of disk.keys()) if (name.startsWith(under)) {
        const [first,...rest] = name.slice(under.length).split('/');
        if (first) entries.set(first,{name:first,folder:!!rest.length});
      }
      return {kind:'folder',path:whole(own),entries:[...entries.values()]};
    },
    find({name}) {
      const [path,line] = name.split(':'),found = actions.look({path});
      return found && {path:found.path,folder:found.kind === 'folder',line:line && Number(line),project:folder,size:found.size,modified:found.modified};
    },
    names:() => ({names:[...disk.keys()],cut:false}),
    read({path,from}) {
      const file = disk.get(inside(path));
      if (file?.problem) throw new Error(file.problem);
      return file ? {data:file.bytes.subarray(from,from + PART_BYTES).toString('base64'),size:file.bytes.length} : null;
    },
    keep({id,name,from,data,isLast}) {
      if (keepProblem) throw new Error(keepProblem);
      const path = `${KEPT}${id}/${name}`,before = from ? disk.get(path).bytes : Buffer.alloc(0);
      disk.set(path,{bytes:Buffer.concat([before,Buffer.from(data,'base64')]),modified:1});
      return isLast ? {path} : {};
    }
  };
  let keepProblem;
  return {
    /** The agent writes a file. */
    write:(path,content) => disk.set(path,{bytes:Buffer.from(content),modified:(disk.get(path)?.modified ?? 0) + 1}),
    remove:path => disk.delete(path),
    /** The files that the user sent, as [path, bytes]. */
    kept:() => [...disk].filter(([path]) => path.startsWith(KEPT)).map(([path,{bytes}]) => [path,bytes]),
    /** While this has a text, no file of the user arrives. */
    refuseFiles:problem => {keepProblem = problem},
    /** The host cannot read this file. */
    refuse:(path,problem) => {disk.get(path).problem = problem},
    answer:({action,...request}) => actions[action]?.(request)
  };
}

// Runs in the page. The programs of the user are on this computer only.
function playApp({reply,extensions,talks:first,part,pages,agent}) {
  if (window !== top) return;
  const {webview} = chrome,{postMessage} = webview;
  window.asked = [];
  // The output of each terminal by its ID, and the terminals that the user stopped.
  window.outputs = {};
  window.stopped = [];
  // The sessions that the page stopped, and its answers to the requests of the agent.
  window.cancelled = [];
  window.answers = [];
  // The terminals that the user started: {chat, folder, machine}.
  window.started = [];
  // The terminals of the user. They outlive the page, as those in the core do.
  let shells = JSON.parse(sessionStorage.getItem('shells')) ?? [];
  for (const {id} of shells) window.outputs[id] = 'ada@shop:~$ ';
  // The screens of the page that show a terminal: {ID of the screen: ID of the terminal}. And what they sent.
  const screens = new Map();
  window.keys = [];
  // The logins that the page began: {id, params}. endLogin({result or error}) ends the last one.
  window.logins = [];
  window.endLogin = (answer, id = window.logins.at(-1).id) => {
    if (answer.result) window.needsLogin = false;
    fromApp({type:'agents',message:{op:'line',agent:agent.id,line:{time:new Date().toISOString(),agent:agent.id,direction:'from_agent',message:{id,...answer}}}});
  };
  /** The text of each message that the agent got. */
  window.prompts = [];
  const showIn = (id, news) => fromApp({type:'agents',message:{op:'terminal',id,...news}});
  const toBytes = text => btoa(String.fromCharCode(...new TextEncoder().encode(text)));
  function useTerminal({does,id,terminal,cols,rows,data,isAutomatic}) {
    if (does === 'attach') {
      if (window.outputs[terminal] === undefined) return showIn(id,{end:{reason:'gone'}});
      if (window.isBroken) return showIn(id,{end:{reason:'lost'}});
      screens.set(id,terminal);
      showIn(id,{size:{cols,rows}});
      showIn(id,{data:toBytes(window.outputs[terminal])});
    }
    if (does === 'type' && !isAutomatic) window.keys.push([screens.get(id),data]);
    if (does === 'detach') screens.delete(id);
  }
  window.print = (terminal, text) => {
    window.outputs[terminal] = (window.outputs[terminal] ?? '') + text;
    for (const [id,own] of screens) if (own === terminal) showIn(id,{data:toBytes(text)});
  };
  function endScreens(terminal, reason) {
    for (const [id,own] of screens) if (own === terminal) showIn(id,{end:{reason}});
  }
  window.breakTerminals = isBroken => {
    window.isBroken = isBroken;
    if (!isBroken) return;
    for (const id of screens.keys()) showIn(id,{end:{reason:'lost'}});
    screens.clear();
  };
  const talks = JSON.parse(sessionStorage.getItem('talks')) ?? first;
  const text = text => [{type:'text',text}];
  function addTo(session, isUser, words, content) {
    talks[session].push({from_user:isUser,text:words,content,time:new Date().toISOString()});
    sessionStorage.setItem('talks',JSON.stringify(talks));
  }
  const toUpdate = ({from_user:isUser,text:words,content = text(words)},index) => ({sessionUpdate:isUser ? 'user_message' : 'agent_message',messageId:'m' + index,content});
  // The part of a talk that ends before this message, and the place of the part before it.
  function partOf(session, end = talks[session].length) {
    const start = Math.max(0,end - (part ?? end));
    return {updates:talks[session].slice(start,end).map((said,index) => toUpdate(said,start + index)),before:start ? 'messageId/m' + start : null};
  }
  // The host keeps a recording as a file.
  const kept = part => part.type === 'audio' ? {type:'resource_link',uri:'file:///home/ada/recordings/a (1).wav',name:'Voice message',mimeType:part.mimeType} : part;
  window.talks = talks;
  // What extensions store in a session.
  const allEntries = () => JSON.parse(sessionStorage.getItem('entries')) ?? {};
  const entriesOf = session => allEntries()[session] ?? [];
  window.addEntry = (session, customType, data) => {
    const own = entriesOf(session),entry = {id:'e' + own.length,timestamp:new Date().toISOString(),customType,data};
    sessionStorage.setItem('entries',JSON.stringify({...allEntries(),[session]:[...own,entry]}));
    fromApp({type:'agents',message:{op:'line',agent:agent.id,session,line:{time:new Date().toISOString(),agent:agent.id,direction:'from_agent',
      message:{method:'_app.circus/entries',params:{sessionId:session,entries:[entry]}}}}});
  };
  let settings = JSON.parse(sessionStorage.getItem('settings')) ?? {summaries:{enabled:false,prompt:null,agents:{}},extensions_off:[]};
  async function answer(message) {
    const {machine} = message;
    const send = reply => fromApp({type:'agents',message:{...reply,machine}});
    const line = (session,direction,message) =>
      send({op:'line',agent:agent.id,session,line:{time:new Date().toISOString(),agent:agent.id,direction,message}});
    // window.told: what the host knew before the page came, such as {news, helpers}.
    const introduce = () => send({op:'ready',agents:[agent],folders:['~'],settings,extensions,shells,...window.told});
    const setShells = next => {
      shells = next;
      sessionStorage.setItem('shells',JSON.stringify(shells));
      introduce();
    };
    window.tellTasks = (steps, status = 200, tasks = []) => {
      window.taskAnswer = {steps,status,tasks};
      send({op:'work_changed',topic:'tasks'});
    };
    // The memory of Circus Core: tellMemory({catalogs, records}, its steps, status).
    window.tellMemory = (all, steps = [], status = 200) => {
      window.memoryAnswer = {all,steps,status};
      send({op:'work_changed',topic:'memory'});
    };
    if (message.op === 'join' || message.op === 'connect') introduce();
    if (message.op === 'change_settings') {
      settings = message.settings;
      sessionStorage.setItem('settings',JSON.stringify(settings));
      send({op:'done',id:message.id});
      introduce();
    }
    const transcripts = JSON.parse(sessionStorage.getItem('transcripts')) ?? {};
    if (message.op === 'page') send({op:'done',id:message.id,result:message.before ? partOf(message.session,Number(message.before.match(/\d+$/)[0])) :
      {updates:pages[message.session] ?? [],before:null,transcripts:Object.values(transcripts[message.session] ?? {}),entries:entriesOf(message.session)}});
    if (message.op === 'entry') {
      if (window.entryFails) return send({op:'error',id:message.id,message:window.entryFails});
      window.addEntry(message.session,message.entry.type,message.entry.data);
      send({op:'done',id:message.id});
    }
    if (message.op === 'keep_transcript') {
      (transcripts[message.session] ??= {})[message.transcript.recording] = message.transcript;
      sessionStorage.setItem('transcripts',JSON.stringify(transcripts));
      send({op:'done',id:message.id});
    }
    // The commands of hc. A check that needs them sets window.runCommand(argv).
    if (['command','transcribe','transcribe_by'].includes(message.op)) {
      const {error,...result} = message.op !== 'command' ? await window.transcribe?.(message.data,message.by) ?? {} : await window.runCommand?.(message.argv) ?? {error:'Circus Core is too old for this.'};
      send(error ? {op:'error',id:message.id,message:error} : {op:'done',id:message.id,result});
    }
    // The tasks of Circus Core, for the check of them: tellTasks(steps of the chat, status, tasks). window.taken: each request
    // to take one. window.takeFails: why Circus Core refuses it.
    if (message.op === 'address') send({op:'done',id:message.id,result:'t-' + message.session});
    if (message.op === 'list' && message.request.path === '/tasks/take') {
      (window.taken ??= []).push(message.request.body);
      send({op:'done',id:message.id,result:window.takeFails ? {status:409,body:{error:window.takeFails}} : {status:200,body:{}}});
    } else if (message.op === 'list' && /^\/(tasks|todo)/.test(message.request.path)) {
      const {steps,status,tasks} = window.taskAnswer ?? {steps:[],status:200,tasks:[]};
      send({op:'done',id:message.id,result:{status,body:status === 200 ? {tasks,task:null,todo:steps} : {error:'A fault'}}});
    }
    if (message.op === 'list' && message.request.path.startsWith('/memory')) {
      const {all,steps,status} = window.memoryAnswer ?? {all:{catalogs:[],records:[]},steps:[],status:200};
      send({op:'done',id:message.id,result:{status,body:status !== 200 ? {error:'A fault'} : message.request.path.startsWith('/memory/steps') ? steps : all}});
    }
    if (message.op === 'history') send({op:'history',agent:agent.id,session:message.session,lines:JSON.parse(sessionStorage.getItem('drafts')) ?? []});
    if (message.op === 'bring') {
      window.brought = message.extensions;
      send({op:'done',id:message.id});
    }
    if (message.op === 'blocks') send({op:'done',id:message.id,result:message.sessions.map(({agent,session}) => ({agent,session,messages:(talks[session] ?? []).map((said,index) => ({id:'m' + index,...said})),
      entries:entriesOf(session).filter(({customType}) => customType === message.type)}))});
    if (message.op === 'file') {
      asked.push(machine ? {...message.file,machine} : message.file);
      const {result,error} = await answerDisk(machine ?? '',message.file);
      if (result && message.file.action === 'find' && !machine) Object.assign(result,{editors:['VS Code'],runs:result.path.endsWith('.js')});
      send(error ? {op:'error',id:message.id,message:error} : {op:'done',id:message.id,result});
    }
    if (message.op === 'start_shell') {
      if (window.startFails) return send({op:'error',id:message.id,message:window.startFails});
      const {terminal,chat,folder} = message,taken = shells.filter(shell => shell.chat === chat).map(({number}) => number);
      let number = 1;
      while (taken.includes(number)) number++;
      window.started.push({chat,folder,machine});
      window.outputs[terminal] = 'ada@shop:~$ ';
      setShells([...shells,{id:terminal,chat,number,started_at:new Date().toISOString(),ended_at:null,exit_code:null}]);
      send({op:'done',id:message.id});
    }
    // window.installs: what the host tells about the agents on the computer. An older host has no such question.
    if (message.op === 'installs') return send(window.installs?.fails ? {op:'error',id:message.id,message:window.installs.fails} : {op:'done',id:message.id,result:window.installs?.list ?? null});
    if (message.op === 'install') {
      const {terminal,agent} = message;
      window.outputs[terminal] = '';
      setShells([...shells,{id:terminal,chat:'install:' + agent,number:1,started_at:new Date().toISOString(),ended_at:null,exit_code:null}]);
      return send({op:'done',id:message.id});
    }
    if (message.op === 'end_shell') {
      setShells(shells.filter(({id}) => id !== message.terminal));
      endScreens(message.terminal,'killed');
      send({op:'done',id:message.id});
    }
    if (message.op === 'leave_shell') setShells(message.code ? shells.map(shell => shell.id === message.terminal ? {...shell,ended_at:new Date().toISOString(),exit_code:message.code} : shell) : shells.filter(({id}) => id !== message.terminal));
    if (message.op === 'finish_shell') {
      setShells(shells.filter(({id}) => id !== message.terminal));
      endScreens(message.terminal,'exited');
    }
    if (message.op === 'terminal') useTerminal(message);
    if (message.op === 'output') send(window.outputs[message.terminal] === undefined ? {op:'error',id:message.id,message:'The terminal is gone'} :
      {op:'done',id:message.id,result:window.outputs[message.terminal]});
    if (message.op === 'send' && !message.message.method) {
      window.answers.push(message.message);
      return line(askers.get(message.message.id),'to_agent',message.message);
    }
    if (message.op === 'send' && message.message.method === 'session/cancel') window.cancelled.push(message.message.params.sessionId);
    // An older host does not know the question.
    if (message.op === 'context') send(window.contexts ? {op:'done',id:message.id,result:window.contexts[message.session] ?? null} : {op:'error',id:message.id,message:'404'});
    if (message.op === 'send' && message.message.method === '$/cancel_request') window.endLogin({error:{code:-32800,message:'Cancelled'}},message.message.params.requestId);
    if (message.op !== 'send' || !message.message.id) return;
    const {id,method,params} = message.message,session = params.sessionId ?? 'empty',talk = talks[session];
    // window.silent: {[method]: true for no answer, or the text of an error}. window.restartHost(): the answers never come.
    window.restartHost = () => send({op:'restarted'});
    const silent = window.silent?.[method];
    if (silent) {
      (window.unanswered ??= []).push(method);
      return silent === true || line(session,'from_agent',{id,error:{code:-32603,message:silent}});
    }
    // window.laterOptions: the options that the agent tells with its first session.
    if (method === 'session/new' && window.laterOptions) {
      agent.options = window.laterOptions;
      introduce();
    }
    if (method === 'auth/login') return window.logins.push({id,params});
    // window.loginStatus: what the agent tells about its login. window.logoutFails: a text, and then no logout works.
    if (method === 'auth/status') return line(session,'from_agent',{id,...(window.loginStatus ? {result:window.loginStatus} : {error:{code:-32601,message:'Method not found'}})});
    if (method === 'auth/logout') {
      if (window.logoutFails) return line(session,'from_agent',{id,error:{code:-32603,message:window.logoutFails}});
      window.loginStatus = {state:'unauthenticated',accounts:[]};
      return line(session,'from_agent',{id,result:{}});
    }
    // window.created: the folder of each new session.
    if (method === 'session/new') (window.created ??= []).push(params.cwd);
    // window.optionsSet: the options that the page set in a session, when the agent has some.
    if (method === 'session/set_config_option') {
      (window.optionsSet ??= []).push(params);
      agent.options = agent.options.map(option => option.configId === params.configId ? {...option,currentValue:params.value} : option);
      return line(session,'from_agent',{id,result:{configOptions:agent.options}});
    }
    if (window.startFails && method === 'session/new') return line(session,'from_agent',{id,error:{code:-32603,message:window.startFails}});
    if (window.needsLogin && ['session/new','session/prompt'].includes(method)) return line(session,'from_agent',{id,error:{code:-32000,message:'Authentication required'}});
    // The chat shows the message before the failure comes.
    if (method === 'session/prompt' && window.fails) return setTimeout(message => line(session,'from_agent',{id,error:{code:-32603,message}}),300,window.fails);
    if (method === 'quota/status') return line(session,'from_agent',{id,result:{pools:window.pools}});
    line(session,'to_agent',message.message);
    if (method === 'session/prompt') window.prompts.push(params.prompt.map(({text}) => text ?? '').join('\n'));
    if (['terminal/cancel','tool_call/cancel'].includes(method)) {
      window.stopped.push(params.terminalId ?? params.toolCallId);
      return line(session,'from_agent',{id,...(window.stopFails ? {error:{code:-32602,message:window.stopFails}} : {result:{}})});
    }
    if (method === 'session/resume') for (const update of [
      // A replay tells these before the messages, as the host does. A check stores them for the next page.
      ...JSON.parse(sessionStorage.getItem('replayed')) ?? [],
      ...(talk ? partOf(session).updates : [{from_user:true,text:'Where is it?'},{from_user:false,text:reply}].map(toUpdate)),
      {sessionUpdate:'replay_complete',...(talk && part && {_meta:{'app.circus/history':{before:partOf(session).before}}})}
    ]) line(session,'from_agent',{method:'session/update',params:{sessionId:session,update}});
    if (method === 'session/prompt' && talk) {
      addTo(session,true,params.prompt.filter(({type}) => type === 'text').map(({text}) => text).join(''),params.prompt.map(kept));
      line(session,'from_agent',{method:'session/update',params:{sessionId:session,update:toUpdate(talk.at(-1),talk.length - 1)}});
    }
    line(session,'from_agent',{id,result:method === 'session/new' ? {sessionId:'empty',...(agent.options.length && {configOptions:agent.options})} : {}});
  }
  webview.postMessage = message => {
    postMessage(message);
    if (message.type === 'agents') setTimeout(answer,0,message.message);
  };
  window.playApp = answer;
  const askers = new Map();
  /** A message of the agent that is no update, such as a request. */
  window.ask = (session, message) => {
    if (message.id) askers.set(message.id,session);
    const line = {time:new Date().toISOString(),agent:agent.id,direction:'from_agent',message};
    // The journal of the host has them after a reload.
    if (message.method === '_app.circus/draft') sessionStorage.setItem('drafts',JSON.stringify([...JSON.parse(sessionStorage.getItem('drafts')) ?? [],line]));
    fromApp({type:'agents',message:{op:'line',agent:agent.id,session,line}});
  };
  window.tell = (session, update, machine) => fromApp({type:'agents',message:{op:'line',agent:agent.id,session,machine,line:{time:new Date().toISOString(),agent:agent.id,direction:'from_agent',
    message:{method:'session/update',params:{sessionId:session,update}}}}});
  /** What the agent tells about itself and not about a session, such as its limits. Asked for them, it tells the last ones. */
  window.tellNews = (method, params) => {
    if (method === 'quota/status_update') window.pools = params.pools;
    fromApp({type:'agents',message:{op:'news',agent:'pi',time:new Date().toISOString(),message:{method,params}}});
  };
  window.say = (session, words, machine) => {
    addTo(session,false,words);
    tell(session,toUpdate(talks[session].at(-1),talks[session].length - 1),machine);
  };
}

/**
 * `disks` has the disk of each machine by its name: {answer({action, path, folder, …})}, also with a promise. This computer has
 * an empty name. `extensions` has the script of each
 * extension by its name. `slowness` is how long a disk thinks, in ms. `talks` has the messages of a session by its ID: [{from_user, text, time}]. The page gets them as
 * window.talks, say(session, text, machine) lets the agent write, tell(session, update, machine) sends another update, and
 * while window.fails has a text, no message arrives. window.outputs has the output of each terminal by its ID,
 * print(terminal, text) adds to it, window.keys has what the user typed as [terminal, text], breakTerminals(isBroken) cuts
 * the connection of the terminals or gives it back, window.stopped has the terminals that the user stopped, and while
 * window.stopFails has a text, no terminal stops. window.started has the terminals that the user started: [{chat, folder, machine}].
 * While window.startFails has a text, none starts. playApp({op:'leave_shell',terminal,code}) ends the program of one.
 * addEntry(session, type, data) stores data of an extension, as an agent or another window does. While window.entryFails has a
 * text, the page cannot store any. runCommand(argv) of the check answers for hc.
 * `pages` has the updates that the host stored for a session by its ID, such as for that of a subagent.
 * `part` is how many messages of a talk come at once: the chat asks for the older ones.
 * `agent` is the agent of all chats. While window.needsLogin is true, it takes no message, see window.logins and endLogin().
 * While window.startFails has a text, the agent does not start and says it.
 * It plays again after a reload. `session` is the chat that the window itself starts with, so the
 * page loads once more, now with the agent. `start` has more fields of the first message from the app.
 */
async function openWithDisks(page,{disks,slowness = 0,reply,extensions = {},talks = {},part,pages = {},session,start,agent = {id:'pi',name:'Pi',options:[]}}) {
  await page.route('https://runner.invalid/extensions/**',route =>
    route.fulfill({body:extensions[new URL(route.request().url()).pathname.split('/')[2]],contentType:'text/javascript'}));
  const played = {reply,talks,part,pages,agent,extensions:Object.keys(extensions).map(name => ({name,title:name,scripts:[`/extensions/${name}/v1/index.js`]}))};
  await page.exposeFunction('answerDisk',async (machine,request) => {
    if (slowness) await new Promise(resolve => setTimeout(resolve,slowness));
    try {
      return {result:await disks[machine].answer(request)};
    } catch (error) {
      return {error:error.message};
    }
  });
  await openNative(page,{agents:true,pages:true,session,...start});
  await page.evaluate(playApp,played);
  await page.evaluate(() => playApp({op:'join'}));
  await page.addInitScript(playApp,played);
  if (session) await reload(page);
}
const openChat = (page,{title,session,folder,machine,agent = 'pi'}) => page.evaluate(({title,session,folder,machine,agent}) =>
  runner.openStored(document.querySelector('iframe').contentWindow,{title,real:{session},state:{harness:agent,folder,...(machine && {machine})}}),
{title,session,folder,machine,agent});

module.exports = {createDisk,openWithDisks,openChat};
