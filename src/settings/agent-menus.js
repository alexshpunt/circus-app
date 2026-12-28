// The menus with the models and the levels of an agent, for the pages of the settings. An agent that did not run yet
// starts once to tell them.

/** agents: {list(), learn(id)}. pickers: the menus of models and levels that the composer has too. */
module.exports = function createAgentMenus({agents,Pop,pickers}) {
  const agentOf = id => agents.list().find(agent => agent.id === id);
  async function show(id, anchor, loading, view) {
    if (!agentOf(id).models.length) {
      loading(true);
      try { await agents.learn(id); } finally { loading(false); }
    }
    const shown = view(agentOf(id));
    if (shown && anchor.offsetParent) Pop.open({anchor,align:'right',view:shown});
  }
  return {
    list:agents.list,
    /** Returns the name that the menu shows. */
    modelName:(agent, model) => agentOf(agent)?.models.find(({key}) => key === model)?.id ?? model,
    /**
     * pick({model, level}) gets a level that the model has: the one from before or else normal. It is absent for a model
     * without levels. none: the name of the row for no model, which calls pick({}). loading(isOn) tells that the agent
     * starts. Fails when the agent does not start.
     */
    pickModel:({agent,anchor,model,none,level,normal,loading,pick}) => show(agent,anchor,loading,({models,recent,levels}) => models.length &&
      pickers.model({models,recent,none,current:model,pick(model) {
        if (!model) return pick({});
        const offered = levels(model);
        pick({model,level:[level,normal].find(name => offered.includes(name)) ?? offered[0]});
      }})),
    pickLevel:({agent,anchor,model,level,normal,loading,pick}) => show(agent,anchor,loading,({levels}) => levels(model).length &&
      pickers.level({levels:levels(model),normal,level,set:pick}))
  };
};
