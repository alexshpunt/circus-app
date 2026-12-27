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

  function toEntry([id,own]) {
    const {about} = own,call = callOf(about?.toolCallId ?? id);
    return {
      id,command:own.command ?? (call && commandOf(call)) ?? '',
      name:about?.name ?? '',machine:about?.machine ?? '',program:about?.program ?? '',
      call:about?.toolCallId ?? call?.id,canStop:!!own.canStop,isRunning:!own.end,
      began:toClock(about?.startedAt ? Date.parse(about.startedAt) : call?.at ?? own.at),
      ...(own.end && {end:toClock(own.end),exit:own.exit})
    };
  }
  return {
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
    /** The output, if the agent sent it. Undefined for a terminal whose output only the agent host can read. */
    outputOf(id) {
      const own = terminals.get(id);
      return own?.about ? undefined : own?.output ?? '';
    }
  };
};
