// Tool calls of an agent as steps of the work. A call comes in parts, and a command can have its
// output in a terminal of its own.
const {readPatch} = require('real/patch');
const {unwrapCommand} = require('real/shell');
const readUnfinished = require('real/unfinished');
const createBackground = require('real/background');

const INPUT_CHUNK = 'app.circus/inputChunk';

const KINDS = {read:'read',fetch:'read',edit:'edit',delete:'edit',move:'edit',search:'search',execute:'run'};
const ENDED = ['completed','failed','cancelled'];
const TERMINAL_CODES = /\x1b(?:\[[0-9;?]*[A-Za-z]|\][^\x07]*\x07)/g;
// Notes of an agent harness to the model. They are not a part of the result.
const HARNESS_NOTES = /<system-result\b[^>]*>[\s\S]*?<\/system-result>\n?/g;
const FENCE = /^```\w*\n([\s\S]*?)\n?```\s*$/;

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
  const background = createBackground({terminals,callOf,toClock,commandOf:call => describe(call)[0].command});

  function terminal(id) {
    if (!terminals.has(id)) terminals.set(id,{output:'',decoder:new TextDecoder()});
    return terminals.get(id);
  }
  // Returns the call when it is new, so that the conversation puts its step into the right turn.
  function updateCall(update, at) {
    const known = calls.get(update.toolCallId);
    const call = known ?? {id:update.toolCallId,at,content:[],step:{agentId:update.toolCallId,at,t:stamp(),began:toClock(at)}};
    calls.set(call.id,call);
    for (const [name,value] of Object.entries(update)) if (value !== null) call[name] = value;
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
    const live = !call.end,actions = describe(call);
    Object.assign(call.step,{
      name:call.name ?? call.kind ?? 'tool',args:call.title ?? '',live,actions,
      result:actions[0].output,exit:actions[0].exit,input:live ? mainText(inputOf(call)) : undefined,
      ...(!live && {end:call.end,durationMs:call._meta?.['app.circus/durationMs'] ?? (call.step.t ? call.end - call.at : undefined)}),
      ...(call.status === 'failed' && {fail:true}),
      ...(call.status === 'cancelled' && {cancelled:true}),
      ...(call.denied && {cancelled:'Denied'})
    });
  }
  function commands() {
    for (const call of streamed) if (call.end) streamed.delete(call);
    return [...streamed].filter(call => KINDS[call.kind] === 'run').flatMap(call => {
      const {command} = inputOf(call);
      return typeof command === 'string' ? [{id:call.id,time:call.at,command,isWhole:!!call.rawInput}] : [];
    });
  }
  const inputOf = call => call.rawInput ?? call.unfinishedInput ?? {};
  function describe(call) {
    const input = inputOf(call),kind = KINDS[call.kind] ?? 'other';
    const failed = call.status === 'failed',changes = call.content.filter(({type}) => type === 'diff').flatMap(changedFiles);
    if (changes.length && !failed) return changes;
    const output = resultText(call);
    if (kind === 'run') return [runAction(call,input,output)];
    const paths = textsOf(input.path ?? input.file_path ?? input.filePath);
    if (!paths.length) paths.push(...textsOf(call.locations?.[0]?.path));
    return [{
      kind,name:call.name ?? call.title ?? 'Tool',output,
      path:paths.map(relative).join(', ') || call.title,
      query:textsOf(input.pattern ?? input.query).join(', ') || call.title,
      ...(failed && {error:output || 'Failed'})
    }];
  }
  function runAction(call, input, output) {
    const shell = terminalOf(call);
    // Some agents give a command as a list of words.
    const command = Array.isArray(input.command) ? input.command.join(' ') : input.command;
    return {
      kind:'run',command:command ? unwrapCommand(command) : shell?.command ?? call.title ?? '',
      output:shell?.output.replace(TERMINAL_CODES,'') || output,
      exit:shell?.exit ?? (call.status === 'failed' ? 1 : call.end ? 0 : undefined)
    };
  }
  function changedFiles({changes = [],patch}) {
    const files = patch?.text ? readPatch(patch.text) : [];
    if (!files.length) return changes.map(({path}) => ({kind:'edit',path:relative(path)}));
    return files.map(file => ({...file,kind:'edit',path:relative(file.path),...(file.from && {from:relative(file.from)})}));
  }
  function resultText({content,rawOutput}) {
    const text = content.filter(({type}) => type === 'content').map(({content}) => content.text ?? `[${content.type}]`).join('\n');
    const clean = typeof rawOutput === 'string' ? rawOutput : text.replace(FENCE,'$1');
    return clean.replace(HARNESS_NOTES,'').replace(TERMINAL_CODES,'') || undefined;
  }
  // Agents leave out the first slash in some patches.
  function relative(path) {
    const root = folder().replace(/\/$/,'') + '/';
    for (const start of [root,root.slice(1)]) if (path.startsWith(start)) return path.slice(start.length);
    return path;
  }

  return {
    updateCall,addContent,updateTerminal,addOutput,readWritten,commands,background,
    find:id => calls.get(id)?.step,
    forget() {
      calls.clear();
      written.clear();
      streamed.clear();
      terminals.clear();
    },
    // A text of an extension to the model stands between the steps: it is no reply of the agent.
    // It is over at once. The chat carries a step without an end into each later group of work.
    note:(name, text, at) => ({at,end:at,t:stamp(),name,args:'',live:false,actions:[{kind:'other',name,output:text}],result:text}),
    deny(id) {
      const call = calls.get(id);
      if (!call) return;
      call.denied = true;
      refresh(call);
    },
    // After the end of the work no call can run, also when the agent did not say how it ended.
    end(at, cancelled) {
      for (const call of calls.values()) {
        if (call.end) continue;
        call.end = at;
        if (cancelled) call.status = 'cancelled';
        refresh(call);
      }
    }
  };
};
