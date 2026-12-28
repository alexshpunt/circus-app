// The kinds of helpers that the user described: [{name, description, agent, model, effort, fallback: {agent, model, effort},
// instructions}]. The agent host keeps them with its settings and gives them to the agents.
module.exports = source => ({
  /** Returns nothing while the host does not answer, and with an older host that has none. */
  list:() => source.settings()?.profiles,
  save:profiles => source.changeSettings({...structuredClone(source.settings()),profiles})
});
