// The limits of the agent that a chat uses. They belong to the account of the agent on its machine, so the news of
// another chat counts here too. An agent can tell them only while it has an open session.
const {readMeters,resetOf} = require('limits/meters');

const MINUTE = 60_000;

/** agents: the way to the agents, see real/link.js. place(): {machine, agent} of the chat. changed(): the limits are others. */
module.exports = function createLimits({agents,place,changed,now = Date.now}) {
  // By machine and agent: {pools, askedAt, isReading}.
  const known = new Map();
  let isReady = false;
  function stateOf({machine,agent}) {
    const key = (agents.machineOf(machine) ?? '') + '\n' + agent;
    if (!known.has(key)) known.set(key,{});
    return known.get(key);
  }
  function take(state, pools = []) {
    // Without a session Claude Code tells none, which says nothing about the ones from before.
    if (state.pools?.length && !pools.length) return;
    state.pools = pools;
  }
  async function ask() {
    const {machine,agent} = place(),state = stateOf({machine,agent});
    if (state.isReading) return;
    Object.assign(state,{isReading:true,askedAt:now()});
    try {
      take(state,(await agents.on(machine).request(agent,'quota/status',{})).pools);
    } catch {
      // Not every agent knows the question.
      take(state,[]);
    } finally {
      state.isReading = false;
      changed();
    }
  }
  const unwatch = agents.watchNews('quota/status_update',({agent,machine,params}) => {
    take(stateOf({machine,agent}),params?.pools);
    // The last news of each agent comes at once, before the chat is there.
    if (isReady) changed();
  });
  isReady = true;
  const limits = {
    /** {meters, isReading}. Without meters the agent told none, so far or at all. */
    now() {
      const {pools = [],isReading} = stateOf(place());
      return {meters:readMeters(pools,now()),isReading:!!isReading};
    },
    /** Asks the agent if it told nothing yet. */
    learn() { if (!stateOf(place()).pools) ask(); },
    /** Asks again, but not more often than once in a minute. */
    refresh() { if (!(now() - stateOf(place()).askedAt < MINUTE)) ask(); },
    /** When a used up limit is over, in ms. about: the limit that the agent named. */
    resetOf(about) {
      const at = resetOf(limits.now().meters,about);
      if (!at) limits.refresh();
      return at;
    },
    close:unwatch
  };
  return limits;
};
