// The terminals that the agent runs in the background. ACP lists those that still run with each state. The agent host
// adds what ACP has no field for: the name, the machine, the times and the call that started it.
const ABOUT = 'app.circus/background';

/**
 * terminals: {id: what the agent told about the terminal}, shared with the steps. callOf(id): the call that started it.
 * commandOf(call): its command.
 */
module.exports = function createBackground({terminals,callOf,commandOf,toClock}) {
  // Those that run in the background now, and all that ever did.
  let listed = new Set();
  const known = new Set();
  // {what the agent told about the terminal: the screens that show it}, for output that comes from the agent itself.
  const screens = new Map();
  // Such output has no carriage return: the agent read it from a pipe.
  const linesOf = text => new TextEncoder().encode(text.replace(/\r?\n/g,'\r\n'));
  function show(own, text) { screens.get(own)?.forEach(screen => screen.show(linesOf(text))); }
  function showAgain(own) {
    screens.get(own)?.forEach(screen => screen.clear());
    show(own,own.output);
  }

  function toEntry([id,own]) {
    const {about} = own,call = callOf(about?.toolCallId ?? id);
    return {
      id,command:own.command ?? (call && commandOf(call)) ?? '',
      name:about?.name ?? '',machine:about?.machine ?? '',program:about?.program ?? '',
      call:about?.toolCallId ?? call?.id,canStop:!!own.canStop,isRunning:!own.end,readOnly:!about,
      began:toClock(about?.startedAt ? Date.parse(about.startedAt) : call?.at ?? own.at),
      ...(own.end && {end:toClock(own.end),exit:own.exit})
    };
  }
  return {
    show,showAgain,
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
    setListed(background) {
      listed = new Set((background ?? []).filter(({type}) => type === 'terminal').map(({terminalId}) => terminalId));
      for (const id of listed) known.add(id);
    },
    /** Whether an update is about a terminal that runs next to the work of the agent. */
    isAbout:({terminalId,_meta}) => listed.has(terminalId) || !!_meta?.[ABOUT],
    /** Without the agent nobody knows what still runs. */
    forget() {
      listed.clear();
      known.clear();
      for (const own of terminals.values()) own.about = undefined;
    },
    /** Those that run come first, then the last ones that ended. */
    list() {
      // A terminal that left the list without an end is in the foreground again. After a restart the agent host tells about
      // those that ended, and the list no longer has them.
      const own = [...terminals].filter(([id,{about,end}]) => end ? about || known.has(id) : listed.has(id)).map(toEntry);
      return own.sort((a,b) => b.isRunning - a.isRunning || (a.isRunning ? a.began - b.began : b.end - a.end));
    },
    /**
     * Shows the output that the agent sent and sends. Nobody can type there. Undefined for a terminal that the agent host
     * has. screen: see screens.js.
     */
    attachTo(id, screen) {
      const own = terminals.get(id);
      if (!own || own.about) return;
      if (!screens.has(own)) screens.set(own,new Set());
      screens.get(own).add(screen);
      screen.clear();
      screen.show(linesOf(own.output));
      return {write() {},resize() {},close() { screens.get(own).delete(screen); }};
    },
    /** The output, if the agent sent it. Undefined for a terminal whose output only the agent host can read. */
    outputOf(id) {
      const own = terminals.get(id);
      return own?.about ? undefined : own?.output ?? '';
    }
  };
};
