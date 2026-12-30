// The agents with the models that the user can choose for them in the settings.
const {readOptions} = require('real/options');
const learnOptions = require('real/learn-options');
const {recent} = require('models/recent');

function realAgents(link, folder) {
  return {
    list:() => link.agents().map(({id,name,options}) => {
      const {models,levels} = readOptions(options);
      return {id,name,models,recent:recent(id,models).map(key => models.find(model => model.key === key)),levels:() => levels};
    }),
    learn:id => learnOptions(link,id,folder())
  };
}
function sampleAgents({harnesses,catalog,levelsFor}) {
  return {
    list:() => harnesses().filter(({id}) => id !== 'antigravity').map(agent => ({
      id:agent.id,name:agent.name,models:catalog.list(agent),recent:catalog.recent(agent).map(catalog.find),
      levels:model => levelsFor(agent,model)
    }))
  };
}

/** link: the connection to the agent host. Without it the samples stand in. */
module.exports = ({link,folder,...samples}) => link ? realAgents(link,folder) : sampleAgents(samples);
