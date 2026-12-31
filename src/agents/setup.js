// Puts the installation of agents into one window: the pages of the settings, the hint of a new chat and the dialog.
const createDialog = require('agents/setup-dialog');
const createHint = require('agents/setup-hint');
const createAgentPage = require('settings/agent-page');

/**
 * settings: see settings/index.js. place: the hint of a new chat comes before it. isHome(): the chat is new. changed(): other
 * agents are there now. start(): the user begins the first chat. menu,
 * working, toast, esc: for the page of an agent.
 */
module.exports = function setUpAgents({source,parts,settings,place,isHome,changed,start,menu,working,toast,esc}) {
  const pages = new Map();
  const hint = createHint({source,place,open:() => settings.open('agents')});
  const dialog = createDialog({...parts,start});
  function update() {
    let isOther = false;
    for (const agent of source.options ? source.list() : []) {
      const {id,step} = agent,isReady = step === 'ready';
      if (isReady === pages.has(id)) continue;
      isOther = true;
      if (isReady) pages.set(id,settings.add(createAgentPage({source,agent,settingsStep:settings.step,menu,working,toast,openTools:() => settings.enter('codemode'),esc})));
      else {
        pages.get(id)();
        pages.delete(id);
      }
    }
    hint.paint(isHome());
    dialog.paint();
    settings.paint();
    // Without pages, the caller compares the agents itself.
    if (isOther || !source.options) changed();
    if (isHome() && source.offers?.()) dialog.open();
  }
  const stop = source.watch(update);
  update();
  return {hint,openDialog:dialog.open,stop};
};
