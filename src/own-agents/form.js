// The form for an agent with a command of its own, for a new one and for a change.
const {wordsOf,lineOf,nameFrom,idFrom,variablesOf} = require('own-agents/command');

/**
 * esc(text). agent: the one to change, or nothing for a new one. isTaken(id): another agent has this name.
 * save(id, registration): resolves when Circus has the agent. leave(id): the form is done, without an ID after Cancel.
 */
module.exports = function createAgentForm({esc,agent,isTaken,save,leave}) {
  const box = document.createElement('form');
  box.className = 'mcp-form';
  box.noValidate = true;
  box.setAttribute('aria-label',agent ? `Change ${agent.name}` : 'Your own agent');
  const variables = Object.entries(agent?.env ?? {}).map(([name,value]) => `${name}=${value}`).join('\n');
  box.innerHTML = `<label class="settings-field"><span>Command that starts the agent. It must speak ACP, the Agent Client Protocol.</span><input name="command" autocomplete="off" spellcheck="false" placeholder="my-agent acp" value="${esc(lineOf(agent?.command ?? []))}"></label>
    <label class="settings-field"><span>Name</span><input name="name" autocomplete="off" spellcheck="false" value="${esc(agent?.name ?? '')}"></label>
    <label class="settings-field"><span>Variables, if the agent needs them, such as an API key. One on each line as NAME=value. They stay on this machine.</span><textarea name="variables" rows="2" autocomplete="off" spellcheck="false">${esc(variables)}</textarea></label>
    <p class="settings-error" role="alert"></p>
    <div class="settings-actions"><button type="button" class="minibtn" data-form="leave" title="Close without a change (Esc)">Cancel</button><button class="mainbtn" title="Start the agent once and keep it">${agent ? 'Save' : 'Add'}</button></div>`;
  const {command,name,variables:lines} = box.elements;
  const error = box.querySelector('.settings-error'),button = box.querySelector('.mainbtn');
  // ownName: the user typed the name, so the command does not change it.
  let ownName = !!agent;
  box.addEventListener('input',({target}) => {
    if (target === name) ownName = !!name.value;
    if (target === command && !ownName) name.value = nameFrom(wordsOf(command.value));
    error.textContent = '';
  });
  box.addEventListener('click',({target}) => { if (target.closest('[data-form]')) leave(); });
  box.addEventListener('keydown',event => {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    leave();
  });
  const refuse = (field, text) => {
    error.textContent = text;
    field.focus();
  };
  box.addEventListener('submit',async event => {
    event.preventDefault();
    const words = wordsOf(command.value),title = name.value.trim(),env = variablesOf(lines.value),id = agent?.id ?? idFrom(title);
    if (!words.length) return refuse(command,'Enter the command of the agent.');
    if (!id) return refuse(name,'Enter a name with a letter from a to z or a digit.');
    if (!agent && isTaken(id)) return refuse(name,`There is already an agent with the name ${title}.`);
    if (!env) return refuse(lines,'Write each variable as NAME=value.');
    const label = button.textContent;
    button.disabled = true;
    button.textContent = 'Starts it…';
    try {
      // The mark and the version of an agent from the registry stay.
      await save(id,{name:title,command:words,env,...agent?.icon && {icon:agent.icon},...agent?.version && {version:agent.version}});
      leave(id);
    } catch (fault) {
      button.disabled = false;
      button.textContent = label;
      error.textContent = fault.message;
    }
  });
  return box;
};
