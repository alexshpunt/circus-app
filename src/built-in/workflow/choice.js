// One row with what runs a helper: the agent, its model and its reasoning level.
const NORMAL_LEVEL = 'medium',USUAL_MODEL = 'Its usual model';

/** none: the name of no choice at all, only where the user can leave it out. */
module.exports = function createChoice({agents,kit}, {label,none}) {
  const {menu,chevron,esc,toast} = kit,box = document.createElement('div');
  box.className = 'settings-agent';
  box.setAttribute('role','group');
  box.setAttribute('aria-label',label);
  box.innerHTML = `<span class="who">${label}</span>` + ['agent','model','level']
    .map(part => `<button type="button" class="minibtn" data-do="${part}"><span></span>${chevron()}</button>`).join('');
  const [agentButton,modelButton,levelButton] = box.querySelectorAll('button');
  let choice = null,loading = false;

  const nameOf = id => agents.list().find(agent => agent.id === id)?.name ?? id;
  function paint() {
    agentButton.firstChild.innerHTML = choice ? `${agents.icon(choice.agent)}${esc(nameOf(choice.agent))}` : none ?? '';
    agentButton.title = 'Agent';
    modelButton.hidden = !choice;
    modelButton.disabled = loading;
    modelButton.firstChild.textContent = loading ? 'Loading…' : choice?.model ? agents.modelName(choice.agent,choice.model) : USUAL_MODEL;
    modelButton.title = choice?.model ?? 'Model';
    levelButton.hidden = !choice?.model;
    levelButton.firstChild.textContent = choice?.effort ?? 'Usual reasoning';
    levelButton.title = 'Reasoning';
  }
  function choose(next) {
    choice = next;
    paint();
  }
  agentButton.onclick = () => menu({anchor:agentButton,width:220,align:'right',
    items:[...none ? [{name:none,current:!choice}] : [],
      ...agents.list().map(({id,name}) => ({name,lead:agents.icon(id),current:id === choice?.agent,agent:id}))],
    // The models of another agent are not the same.
    onPick:({agent}) => choose(agent ? {agent} : null)});

  function open(show, anchor, pick) {
    const {agent,model,effort} = choice;
    show({agent,anchor,model,none:USUAL_MODEL,level:effort,normal:NORMAL_LEVEL,pick,loading(isOn) {
      loading = isOn;
      paint();
    }}).catch(error => toast(error.message));
  }
  modelButton.onclick = () => open(agents.pickModel,modelButton,
    ({model,level}) => choose({agent:choice.agent,...(model && {model}),...(level && {effort:level})}));
  levelButton.onclick = () => open(agents.pickLevel,levelButton,effort => choose({...choice,effort}));

  return {box,get:() => choice,set:choose};
};
