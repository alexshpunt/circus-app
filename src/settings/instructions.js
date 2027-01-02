// Settings → Instructions: what the user tells all agents.
const {GLOBAL} = require('instructions/client'),createField = require('instructions/field');

module.exports = function createInstructions({client,...needs}) {
  const box = document.createElement('div');
  box.innerHTML = `<h2>Instructions</h2>
    <p>Circus gives these instructions to every agent and helper, including those on other machines.</p>
    <div class="settings-card"></div>
    <p class="settings-foot">A change reaches each chat with its next message. To remove the instructions, clear the field and save. A project can have more of its own: see the page Projects.</p>
    <p role="alert" data-problem></p>`;
  const field = createField({...needs,client,place:GLOBAL,label:'Instructions for all agents'}),card = box.querySelector('.settings-card'),problem = box.querySelector('[data-problem]');
  card.append(field.element);

  function paint() {
    field.paint();
    const state = client.state();
    card.hidden = box.querySelector('.settings-foot').hidden = state === 'old' || state === 'failed';
    problem.textContent = {old:'This needs a newer Circus Core.',failed:`Circus Core did not answer: ${client.error()}`}[state] ?? '';
  }
  return {id:'instructions',group:'Agents',name:'Instructions',icon:'Document text',box,paint};
};
