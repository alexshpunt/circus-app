// Settings → All agents: which agents are on this computer, and the installation of the others. An installed agent has a page
// of its own below, see agent-page.js.
const createList = require('agents/setup-list');
const createLog = require('agents/setup-log');
const createOwnAgents = require('own-agents/settings');

/** own: see own-agents/settings.js. The prototype has no such agents in some of its scenes. */
module.exports = function createAgentsSettings({source,own,...parts}) {
  const box = document.createElement('div');
  box.innerHTML = '<h2>All agents</h2><p>An agent does the work in a chat. These agents work in Circus. Open a row to see the command that installs it.</p>';
  const list = createList({source,...parts,opened:id => log.show(id),started:paint});
  // The page goes to the log only for a question.
  const log = createLog({source,isNear:list.hasFocus,asked:() => log.box.scrollIntoView({block:'nearest'})});
  const note = Object.assign(document.createElement('p'),{className:'setup-search'});
  note.setAttribute('role','status');
  const added = own && createOwnAgents({icon:parts.icons.agent,done:parts.icons.done,isKnown:id => source.list().some(agent => agent.id === id),...own});
  box.append(note,list.box,log.box,...added ? [added.box] : []);
  // The user can install or remove an agent outside of Circus.
  if (source.look) new IntersectionObserver(([{isIntersecting}]) => isIntersecting && source.look(true)).observe(box);
  function paint() {
    const search = source.search();
    note.hidden = search === 'done';
    note.textContent = search === 'failed' ? `Circus cannot look for the agents: ${source.reason()}` : 'Circus looks for the agents…';
    log.paint();
    list.paint();
    added?.paint();
  }
  return {id:'agents',group:'Agents',name:'All agents',icon:'Apps',box,paint,shown:own?.agents.read,known:() => true};
};
