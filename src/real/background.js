// What the agent runs in the background: terminals, tool calls and subagents. ACP lists those that still run with each
// state. For a terminal the agent host adds what ACP has no field for: the name, the machine, the times and the call that
// started it.
const {shortName} = require('real/call-names');

const ABOUT = 'app.circus/background';
const OUTCOMES = {completed:'completed',failed:'failed',cancelled:'stopped'};

/**
 * terminals: {id: what the agent told about the terminal} and calls: {id: tool call}, shared with the steps. callOf(id):
 * the call that started a terminal. commandOf(call): its command, if it has one.
 */
module.exports = function createBackground({terminals,calls,callOf,commandOf,toClock}) {
  // Those that run in the background now, and all that ever did. The ID of a call can be that of a terminal too.
  let listed = new Set(),listedCalls = new Set(),listedAgents = new Set();
  const known = new Set(),knownCalls = new Set();
  // {session: what the agent told about its subagent}.
  const subagents = new Map();
  // {what the agent told about the terminal: the screens that show it}, for output that comes from the agent itself.
  const screens = new Map();
  // Such output has no carriage return: the agent read it from a pipe.
  const linesOf = text => new TextEncoder().encode(text.replace(/\r?\n/g,'\r\n'));
  function show(own, text) { screens.get(own)?.forEach(screen => screen.show(linesOf(text))); }
  function showAgain(own) {
    screens.get(own)?.forEach(screen => screen.clear());
    show(own,own.output);
  }

  // A call has only its result, so what it shows is a text that mostly grows.
  const shown = new Map(),resultOf = call => call.step.result ?? '';
  function showCall(call) {
    if (!screens.get(call)?.size) return;
    const before = shown.get(call),text = resultOf(call);
    shown.set(call,text);
    if (!text.startsWith(before)) screens.get(call).forEach(screen => screen.clear());
    const added = text.startsWith(before) ? text.slice(before.length) : text;
    if (added) show(call,added);
  }
  function callEntry(id) {
    const call = calls.get(id),command = commandOf(call),name = call.title ?? shortName(call.name) ?? 'Tool';
    return {
      id,kind:'call',name:command ? '' : name,command:command ?? '',machine:'',program:'',call:id,
      canStop:!call.end && !!call.capabilities?.cancel,isRunning:!call.end,readOnly:true,began:call.at,
      ...(call.end && {end:call.end,outcome:OUTCOMES[call.status] ?? 'stopped'})
    };
  }
  function agentEntry(id) {
    const {title,capabilities,at} = subagents.get(id);
    // The step with the list of the subagents knows it by its session.
    return {id,call:id,kind:'subagent',name:title || 'Subagent',command:'',machine:'',program:'',canStop:!!capabilities?.cancel,isRunning:true,readOnly:true,began:at};
  }
  function knowSubagent(id, at) {
    if (!subagents.has(id)) subagents.set(id,{at});
    return subagents.get(id);
  }

  // Undefined for a terminal whose output only the agent host can read.
  function textOf(own) {
    if (!own || own.about) return;
    return own.step ? resultOf(own) : own.output ?? own.description ?? '';
  }
  function toEntry([id,own]) {
    const {about} = own,call = callOf(about?.toolCallId ?? id);
    return {
      id,command:own.command ?? (call && commandOf(call)) ?? '',
      name:about?.name ?? '',machine:about?.machine ?? '',program:about?.program ?? '',folder:about?.folder,
      call:about?.toolCallId ?? call?.id,canStop:!!own.canStop,isRunning:!own.end,readOnly:!about,
      ...(about?.machine && {isElsewhere:true}),
      began:about?.startedAt ? Date.parse(about.startedAt) : call?.at ?? own.at,
      ...(own.end && {end:own.end,exit:own.exit})
    };
  }
  return {
    show,showAgain,showCall,
    /** Whether this call runs on in the background after the work. */
    has:({id}) => listedCalls.has(id),
    /** An update tells only what changed. */
    takeSubagent({sessionId,title,description,capabilities}, now) {
      const own = knowSubagent(sessionId,now),told = {title,description,capabilities};
      for (const [name,value] of Object.entries(told)) if (value !== undefined) own[name] = value;
    },
    /** Keeps what an update tells besides the command and the output. */
    take(own, {capabilities,exitStatus,_meta}, now) {
      own.at ??= now;
      if (_meta?.[ABOUT]) {
        own.about = _meta[ABOUT];
        // The agent host always tells the whole state, so a terminal without an exit runs, also after a restart of it.
        if (!exitStatus) own.end = own.exit = undefined;
      }
      // An update without this field changes nothing.
      if (capabilities !== undefined) own.canStop = !!capabilities?.cancel;
      if (exitStatus) own.end ??= own.about?.endedAt ? Date.parse(own.about.endedAt) : now;
    },
    /** The complete list of a state. Without a list the agent tells nothing about its background work. */
    setListed(background, now) {
      const idsOf = (kind, field) => new Set((background ?? []).filter(({type}) => type === kind).map(item => item[field]));
      listed = idsOf('terminal','terminalId');
      const before = listedCalls;
      listedCalls = idsOf('tool_call','toolCallId');
      // The agent told no end, so such a call goes on in the foreground.
      for (const id of before) if (!listedCalls.has(id) && !calls.get(id)?.end) knownCalls.delete(id);
      listedAgents = idsOf('subagent','sessionId');
      for (const id of listed) known.add(id);
      for (const id of listedCalls) knownCalls.add(id);
      for (const id of listedAgents) knowSubagent(id,now);
    },
    /** Whether an update is about something that runs next to the work of the agent. */
    isAbout:({terminalId,toolCallId,_meta}) => listed.has(terminalId) || listedCalls.has(toolCallId ?? terminalId) || !!_meta?.[ABOUT],
    /** Without the agent nobody knows what still runs. */
    forget() {
      for (const ids of [listed,listedCalls,listedAgents,known,knownCalls]) ids.clear();
      for (const own of terminals.values()) own.about = undefined;
    },
    /** Those that run come first, then the last ones that ended. */
    list() {
      // A terminal that left the list without an end is in the foreground again. After a restart the agent host tells about
      // those that ended, and the list no longer has them.
      const own = [...terminals].filter(([id,{about,end}]) => end ? about || known.has(id) : listed.has(id)).map(toEntry);
      // A call can be in an older part of the chat. Without it an entry could tell nothing.
      const ids = new Set(own.map(({id}) => id)),others = [...knownCalls].filter(id => calls.has(id) && !ids.has(id));
      // The times of the journal decide the order. On the clock of the chat, one time differs a little with each reading.
      return own.concat(others.map(callEntry),[...listedAgents].map(agentEntry))
        .sort((a,b) => b.isRunning - a.isRunning || (a.isRunning ? a.began - b.began : b.end - a.end))
        .map(entry => ({...entry,began:toClock(entry.began),...(entry.end && {end:toClock(entry.end)})}));
    },
    /**
     * Shows the output that the agent sent and sends. Nobody can type there. Undefined for a terminal that the agent host
     * has. screen: see screens.js.
     */
    attachTo(id, screen) {
      const own = terminals.get(id) ?? calls.get(id) ?? subagents.get(id),text = textOf(own);
      if (text === undefined) return;
      if (!screens.has(own)) screens.set(own,new Set());
      screens.get(own).add(screen);
      shown.set(own,text);
      screen.clear();
      screen.show(linesOf(text));
      return {write() {},resize() {},focus() {},close() { screens.get(own).delete(screen); }};
    },
    /** The output, if the agent sent it. Undefined for a terminal whose output only the agent host can read. */
    outputOf(id) {
      const own = terminals.get(id) ?? calls.get(id) ?? subagents.get(id);
      return own ? textOf(own) : '';
    }
  };
};
