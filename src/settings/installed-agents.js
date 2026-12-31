// Settings → All agents: which agents are on this computer, and the installation of the others. An installed agent has a page
// of its own below, see agent-page.js.
const createList = require('agents/setup-list');
const createLog = require('agents/setup-log');

module.exports = function createAgentsSettings({source,settingsStep,...parts}) {
  const box = document.createElement('div');
  box.innerHTML = '<h2>All agents</h2><p>An agent does the work in a chat. These agents work in Circus. Open a row to see the command that installs it.</p>';
  const list = createList({source,...parts,opened:id => log.show(id),started:paint});
  // The page goes to the log only for a question.
  const log = createLog({source,isNear:list.hasFocus,asked:() => log.box.scrollIntoView({block:'nearest'})});
  const note = Object.assign(document.createElement('p'),{className:'setup-search'});
  note.setAttribute('role','status');
  box.append(note,list.box,log.box);
  // The user can install or remove an agent outside of Circus.
  if (source.look) new IntersectionObserver(([{isIntersecting}]) => isIntersecting && source.look(true)).observe(box);
  // More than one row can wait for a login. Back leaves the last one that the user opened.
  const logins = new Map();
  let active,finish;
  function paint() {
    const search = source.search();
    note.hidden = search === 'done';
    note.textContent = search === 'failed' ? `Circus cannot look for the agents: ${source.reason()}` : 'Circus looks for the agents…';
    log.paint();
    list.paint();
    for (const agent of source.list()) {
      if (agent.step === 'ready' && agent.loginStep) logins.set(agent.id,agent.name);
      else logins.delete(agent.id);
    }
    const last = [...logins.keys()].at(-1);
    if (active === last) return;
    finish?.();
    active = last;
    finish = last && settingsStep(box,'Log in to ' + logins.get(last),() => {
      source.login(last);
      list.rowOf(last)?.querySelector('[data-setup=login]')?.focus({preventScroll:true});
    });
  }
  return {id:'agents',group:'Agents',name:'All agents',icon:'Apps',box,paint,known:() => true};
};
