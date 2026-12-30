// Tool calls of an agent as steps of the work. A call comes in parts, and a command can have its
// output in a terminal of its own. A script calls tools of its own: they are actions of its step.
const {editsIn,editAskedIn} = require('real/edits');
const {shortName,isScript,kindOf,describeOther,plannedWait} = require('real/call-names');
const {resultText,mediaIn,commandOutput,linesRead,matchesRead,reasonOf} = require('real/results');
const {wordsIn,shownIn} = require('real/content');
const {unwrapCommand} = require('real/shell');
const readHistorySearch = require('real/found-steps');
const readUnfinished = require('real/unfinished');
const createBackground = require('real/background');

const INPUT_CHUNK = 'app.circus/inputChunk';
const PARENT = 'app.circus/parentToolCallId',DURATION = 'app.circus/durationMs';

// The line about a silent command also has two times.
const LONGEST_NAME = 60;

const ENDED = ['completed','failed','cancelled'];
const TERMINAL_CODES = /\x1b(?:\[[0-9;?]*[A-Za-z]|\][^\x07]*\x07)/g;

const bytes = data => Uint8Array.from(atob(data),character => character.charCodeAt(0));
// Every tool has an input of its own form: a path can also be a list of paths or an object.
const textsOf = value => [value].flat().filter(item => typeof item === 'string');
// The text that the agent works on is the longest one: a command, a script or the new text of a file.
const mainText = input => Object.values(input).flatMap(textsOf).reduce((longest,text) => text.length > longest.length ? text : longest,'');

module.exports = function createSteps({folder,toClock,stamp}) {
  const calls = new Map(),terminals = new Map();
  // Calls whose arguments the agent still writes. They come in very small parts, so the chat reads
  // them only when it draws.
  const written = new Set();
  // The calls that came this way and still run.
  const streamed = new Set();
  const background = createBackground({terminals,calls,callOf,toClock,commandOf:call => describe(call)[0]?.command});

  function terminal(id) {
    if (!terminals.has(id)) terminals.set(id,{output:'',decoder:new TextDecoder()});
    return terminals.get(id);
  }
  // Returns the call when it is new, so that the conversation puts its step into the right turn. A call with a parent has
  // no step of its own there. Without its parent, such as at the start of a part of the history, it stands alone.
  function updateCall(update, at) {
    const known = calls.get(update.toolCallId);
    const call = known ?? {id:update.toolCallId,at,content:[],step:{agentId:update.toolCallId,at,t:stamp(),began:toClock(at)}};
    calls.set(call.id,call);
    if (!known) join(call,calls.get(update._meta?.[PARENT]));
    for (const [name,value] of Object.entries(update)) if (value !== null) call[name] = value;
    // Nobody can stop it any more.
    if (update.capabilities === null) call.capabilities = undefined;
    if (ENDED.includes(call.status)) call.end ??= at;
    const chunk = update._meta?.[INPUT_CHUNK];
    if (chunk) {
      call.inputText = (call.inputText ?? '') + chunk;
      written.add(call);
      if (!call.end) streamed.add(call);
      return known ? undefined : call;
    }
    if (update.rawInput) {
      written.delete(call);
      call.inputText = undefined;
    }
    refresh(call);
    return known ? undefined : call;
  }
  function join(call, parent) {
    if (!parent) return;
    call.parent = parent;
    (parent.children ??= []).push(call);
    (rootOf(call).step.members ??= []).push(call.id);
  }
  const rootOf = call => call.parent ? rootOf(call.parent) : call;
  function readWritten() {
    for (const call of written) {
      call.unfinishedInput = readUnfinished(call.inputText) ?? call.unfinishedInput;
      refresh(call);
    }
    written.clear();
  }
  function addContent({toolCallId,content}, at) {
    const call = calls.get(toolCallId);
    if (!call) return;
    call.content = [...call.content,content];
    refresh(call);
  }
  function updateTerminal(update, now) {
    const {terminalId,command,output,exitStatus} = update,state = terminal(terminalId);
    background.take(state,update,now);
    if (command) state.command = command;
    if (output) {
      state.decoder = new TextDecoder();
      state.output = state.decoder.decode(bytes(output.data),{stream:true});
      background.showAgain(state);
    }
    if (exitStatus) state.exit = exitStatus.exitCode ?? undefined;
    refreshTerminal(terminalId);
  }
  function addOutput({terminalId,data}) {
    const state = terminal(terminalId),added = state.decoder.decode(bytes(data),{stream:true});
    state.output += added;
    background.show(state,added);
    refreshTerminal(terminalId);
  }
  function refreshTerminal(id) {
    for (const call of calls.values()) if (terminalOf(call) === terminals.get(id)) refresh(call);
  }
  // Codex gives the terminal of a command the ID of its call.
  const terminalIdOf = call => call.content.find(({type}) => type === 'terminal')?.terminalId ?? call.id;
  const terminalOf = call => terminals.get(terminalIdOf(call));
  function callOf(id) {
    return calls.get(id) ?? [...calls.values()].find(call => terminalIdOf(call) === id);
  }

  function refresh(call) {
    const live = !call.end && !call.left,end = call.end ?? call.left,input = inputOf(call),own = call.children ? [] : describe(call);
    const durationMs = call._meta?.[DURATION] ?? (call.step.t ? end - call.at : undefined);
    call.actions = call.children ? call.children.flatMap(({actions}) => actions) : own;
    // Inside a script, an action has no step that could tell these.
    if (call.parent && !call.children) call.actions = own.map(action => ({
      ...action,...(!live && {ms:durationMs}),...(isStopped(call) && {error:call.denied ? 'Denied' : 'Stopped'})
    }));
    if (call.parent && opensOnly(call)) call.actions = [];
    const runsScript = isScript(call),result = runsScript || call.children ? resultText(call) : own[0].output;
    Object.assign(call.step,{
      name:runsScript ? 'codemode' : shortName(call.name) ?? call.kind ?? 'tool',args:call.title ?? '',live,actions:call.actions,
      result,exit:own[0]?.exit,input:live ? mainText(input) : undefined,
      ...(runsScript && {source:input.code ?? ''}),
      ...((runsScript || call.children) && mediaIn(call)),
      ...(!live && {end,durationMs}),
      ...(call.status === 'failed' && {fail:true}),
      ...(sessionsOf(call).length && {sessions:sessionsOf(call)}),
      ...(runsScript && call.status === 'failed' && {error:reasonOf(result)}),
      ...(call.status === 'cancelled' && {cancelled:true}),
      ...(call.denied && {cancelled:'Denied'})
    });
    background.showCall(call);
    if (call.parent) refresh(call.parent);
  }
  // The sessions of other agents that the call is about, such as those that it waits for.
  const sessionsOf = call => call.content.filter(({type}) => type === 'session').map(({sessionId}) => sessionId);
  const isStopped = call => call.denied || call.status === 'cancelled';
  // An edit in a script first opens the file, and its next call has the change.
  const opensOnly = ({status,rawInput}) => status === 'completed' && (rawInput?.open ?? rawInput?.write) !== undefined;
  function commands() {
    for (const call of streamed) if (call.end) streamed.delete(call);
    return [...streamed].filter(call => kindOf(call) === 'run').flatMap(call => {
      const {command} = inputOf(call);
      return typeof command === 'string' ? [{id:call.id,time:call.at,command,isWhole:!!call.rawInput}] : [];
    });
  }
  /** What the user allows with this call: {command}, or {about} for a tool that runs no command. */
  function askedBy(id) {
    const call = calls.get(id);
    if (!call) return;
    const {title} = call,own = call.rawInput?.command,kind = kindOf(call);
    const command = Array.isArray(own) ? own.join(' ') : typeof own === 'string' ? own : undefined;
    if (kind === 'run') return {command:command ?? title};
    const name = title ?? shortName(call.name);
    // A tool without a kind can run a command too, so the user sees it. The word in other tools is a name such as "insert".
    return {about:[name,kind === 'other' && command].filter(Boolean).join('\n')};
  }
  // What runs in this step now: {what, at, wait}. Nothing while the model still writes the call.
  function runningIn(step) {
    let call = calls.get(step.agentId);
    for (let child = call; child; child = child.children?.findLast(({end}) => !end)) call = child;
    if (!call || call.status === 'pending' && !call.rawInput) return;
    const action = isScript(call) || call.children ? undefined : call.actions?.at(-1);
    const name = !action ? 'a script' : action.kind === 'run' ? action.command : [action.name,action.path].filter(Boolean).join(' ');
    const [line] = name.trim().split('\n'),what = line.length > LONGEST_NAME ? line.slice(0,LONGEST_NAME) + '…' : line;
    return {what,at:call.at,wait:plannedWait(call.name,action?.command)};
  }
  function inputOf(call) {
    const input = call.rawInput ?? call.unfinishedInput ?? {};
    return isScript(call) ? input.arguments ?? input : input;
  }
  // A script says nothing by itself: its step has the actions of its calls.
  function describe(call) {
    if (isScript(call)) return [];
    const input = inputOf(call),kind = kindOf(call);
    if (kind === 'run') return [runAction(call,input)];
    const output = resultText(call),failed = call.status === 'failed',about = {output,...mediaIn(call),...(failed && {error:reasonOf(output)})};
    const changes = failed ? [] : editsIn(call,input);
    if (changes.length) return changes.map((change, at) => ({...change,path:relative(change.path),...(change.from && {from:relative(change.from)}),
      ...(at === changes.length - 1 && mediaIn(call))}));
    const name = shortName(call.name) ?? call.title ?? 'Tool';
    if (kind === 'other') return [otherAction(call,input,name,about)];
    const paths = textsOf(input.path ?? input.file_path ?? input.filePath);
    if (!paths.length) paths.push(...textsOf(call.locations?.[0]?.path));
    const path = paths.map(relative).join(', ');
    if (path.startsWith('shell:') && kind === 'edit') return [{kind:'other',name,...terminalWords(name,path,input),...about}];
    return [{
      kind,name,path:path || call.title,query:textsOf(input.pattern ?? input.query).join(', ') || call.title,...about,
      ...(kind === 'edit' && fileChange(call,name,input,path)),
      ...(kind === 'read' && !failed && linesRead(call,output)),
      ...(kind === 'search' && !failed && matchesRead(output,relative))
    }];
  }
  // What happened to the file when the result does not show it.
  function fileChange(call, name, input, path) {
    // The agent still writes the arguments, so a part of the text could look like the whole change.
    if (!call.rawInput) return {};
    const isWhole = !['at','from','before','after'].some(field => input[field] !== undefined);
    if ((name === 'delete' || call.kind === 'delete') && isWhole) return {deleted:true};
    if ((name === 'move' || call.kind === 'move') && input.target) return {from:path,path:relative(input.target)};
    if (name === 'copy' && input.target) return {kind:'write',path:relative(input.target)};
    return editAskedIn(input);
  }
  // The arguments show in the opened step.
  function otherAction(call, input, name, about) {
    const {words,facts} = describeOther(call,input);
    return {kind:'other',name,path:facts,...(words && {words}),...(Object.keys(input).length && {input}),...about};
  }
  const terminalWords = (name, path, {text}) => name === 'delete' ? {words:['Stopped','Stopping'],path}
    : {words:['Typed','Typing'],path:[text,path].filter(Boolean).join(' · ')};
  function runAction(call, input) {
    const shell = terminalOf(call),raw = call.rawOutput ?? {};
    // Some agents give a command as a list of words.
    const command = Array.isArray(input.command) ? input.command.join(' ') : input.command;
    // A command in the background can go on after its call.
    const ended = raw.status === 'running' ? undefined : call.status === 'failed' ? 1 : call.end ? 0 : undefined;
    const action = {
      kind:'run',command:command ? unwrapCommand(command) : shell?.command ?? call.title ?? '',
      output:shell?.output.replace(TERMINAL_CODES,'') || commandOutput(call),
      exit:shell?.exit ?? raw.exitCode ?? ended,...mediaIn(call),
      ...(typeof input.description === 'string' && {purpose:input.description})
    };
    return readHistorySearch(action,call.at) ?? action;
  }
  // Agents leave out the first slash in some patches.
  function relative(path) {
    const root = folder().replace(/\/$/,'') + '/';
    for (const start of [root,root.slice(1)]) if (path.startsWith(start)) return path.slice(start.length);
    return path;
  }

  return {
    updateCall,addContent,updateTerminal,addOutput,readWritten,commands,askedBy,runningIn,background,
    /** The step with this call. A call of a script is in the step of the script. */
    find:id => calls.has(id) ? rootOf(calls.get(id)).step : undefined,
    forget() {
      calls.clear();
      written.clear();
      streamed.clear();
      terminals.clear();
    },
    // A text of an extension to the model stands between the steps: it is no reply of the agent.
    // It is over at once. The chat carries a step without an end into each later group of work.
    note(name, content, at) {
      const text = wordsIn(content).join('');
      return {at,end:at,t:stamp(),name,args:'',live:false,actions:[{kind:'other',name,output:text,...shownIn(content)}],result:text};
    },
    deny(id) {
      const call = calls.get(id);
      if (!call) return;
      call.denied = true;
      refresh(call);
    },
    // After the end of the work no call can run, also when the agent did not say how it ended. One in the background
    // runs on, and only the turn does not wait for it any more.
    end(at, cancelled) {
      for (const call of calls.values()) {
        if (call.end) continue;
        const runsOn = background.has(call);
        call[runsOn ? 'left' : 'end'] ??= at;
        if (cancelled && !runsOn) call.status = 'cancelled';
        refresh(call);
      }
    }
  };
};
