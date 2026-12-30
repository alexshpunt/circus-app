// The options that only one agent has, such as its permissions: what the user chose for its new chats. The model and the
// reasoning have their own menu in each chat. The agent host keeps the choice, because it starts helpers too.
const OWN_MENU = ['model','thought_level'];
const SWITCH = [{value:true,name:'On'},{value:false,name:'Off'}];
const valuesOf = ({type,options = []}) => type === 'boolean' ? SWITCH
  : options.flatMap(option => option.options ?? [option]).map(({value,name}) => ({value,name}));

/** offered: the configOptions of ACP. Returns [{id, name, values: [{value, name}]}]. */
const ownOptions = (offered = []) => offered.filter(({category,type}) => !OWN_MENU.includes(category) && ['select','boolean'].includes(type))
  .map(option => ({id:option.configId,name:option.name,values:valuesOf(option)}));

/** The next request that brings a new session closer to the choice of the user, or nothing. done: the IDs of those before it. */
function nextChoice(chosen = {}, offered, done) {
  for (const option of offered) {
    const {configId,type,currentValue} = option,value = chosen[configId];
    if (value === undefined || value === currentValue || done.has(configId) || OWN_MENU.includes(option.category)) continue;
    // Another version of the agent can lack the value.
    if (valuesOf(option).some(known => known.value === value)) return {configId,type:type === 'boolean' ? 'boolean' : 'id',value};
  }
}

/** The options of the agents on this computer, for their pages. link: that of this computer. */
function createAgentOptions(link) {
  const chosen = () => link().settings()?.agent_options;
  return {
    /** Nothing with an older agent host, because it would forget the choice. */
    of:id => chosen() ? ownOptions(link().agents().find(agent => agent.id === id)?.options) : [],
    canKeep:() => !!chosen(),
    chosen:id => chosen()?.[id] ?? {},
    /** value: nothing for what the agent does by itself. */
    set(id, option, value) {
      const settings = structuredClone(link().settings()),own = {...settings.agent_options[id]};
      if (value === undefined) delete own[option];
      else own[option] = value;
      settings.agent_options[id] = own;
      if (!Object.keys(own).length) delete settings.agent_options[id];
      return link().changeSettings(settings);
    }
  };
}
module.exports = {createAgentOptions,nextChoice};
