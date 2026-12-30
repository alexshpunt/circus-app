// Settings → All agents: which agents are on this computer, and the installation of the others. An installed agent has a page
// of its own below, see agent-page.js.
const createList = require('agents/setup-list');
const createLog = require('agents/setup-log');

module.exports = function createAgentsSettings({source,...parts}) {
  const box = document.createElement('div');
  box.innerHTML = '<h2>All agents</h2><p>An agent does the work in a chat. These agents work in Circus. Open a row to see the command that installs it.</p>';
  const list = createList({source,...parts,opened:id => log.show(id),started:paint});
  // The page goes to the log only for a question.
  const log = createLog({source,isNear:list.hasFocus,asked:() => log.box.scrollIntoView({block:'nearest'})});
  box.append(list.box,log.box);
  function paint() {
    log.paint();
    list.paint();
  }
  return {id:'agents',group:'Agents',name:'All agents',icon:'Apps',box,paint,known:() => true};
};
