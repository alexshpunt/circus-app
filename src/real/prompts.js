// The step System prompt changed, with what changed: the prompt, the tools, the instruction files or the skills of the
// agent. The host keeps each version. The agent tells nothing about them, so their steps come in from the side.
const clockText = at => new Date(at).toTimeString().slice(0,8);
const isGone = value => value === null || value === undefined;

/**
 * read: asks the host for the versions, changesOf(since) for the changes of one, see the README of the host.
 * changed: there are new steps to place.
 */
module.exports = function createPrompts({read,changesOf,changed}) {
  const steps = new Map();
  let run = 0;
  function stepOf(since, parts, missing) {
    const at = Date.parse(since);
    const prompt = parts.map(({name,before,after}) => ({name,path:name,before:before ?? '',after:after ?? '',
      ...(isGone(before) && {state:'new'}),...(isGone(after) && {state:'gone'})}));
    return {agentId:'prompt/'+since,at,end:at,t:clockText(at),name:'prompt',args:'',live:false,actions:[{kind:'other',name:'prompt',
      words:['System prompt changed','System prompt changed'],path:prompt.map(({name}) => name).join(', '),prompt,missing}]};
  }
  return {
    /** Also after each new version. An older host and an agent without a prompt have none. */
    async load() {
      const own = ++run,{versions} = await read().catch(() => undefined) ?? {versions:[]};
      const fresh = versions.filter(({since,changed:parts}) => parts.length && !steps.has(since));
      for (const {since,missing = []} of fresh) {
        const parts = await changesOf(since).catch(() => []);
        if (own !== run) return;
        if (parts.length) steps.set(since,stepOf(since,parts,missing));
      }
      if (fresh.length) changed();
    },
    /** Puts the steps into their turns, and returns the turns that got one. hasOlder: the start of the chat is not loaded. */
    place(turns, hasOlder) {
      const touched = new Set();
      for (const step of steps.values()) {
        const turn = turns.findLast(({at}) => at <= step.at) ?? (hasOlder ? undefined : turns[0]);
        if (!turn || turn.tools.some(({agentId}) => agentId === step.agentId)) continue;
        // The place of a step in the list is its name in the page. The chat sorts by the time.
        turn.tools.push(step);
        touched.add(turn);
      }
      return [...touched];
    },
    forget() {
      run++;
      steps.clear();
    }
  };
};
