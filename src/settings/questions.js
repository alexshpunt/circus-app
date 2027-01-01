// Settings → Questions: what the sidebar asks before it acts. "Don't ask again" in a question turns it off,
// and here the user turns it on again. The question before an agent at work closes has no switch.
const {createExample} = require('settings/examples');
const {question} = require('sidebar/samples');
const QUESTIONS = {
  restart:['Ask before a restart while the agent works','<strong>Backend</strong> is working.','Stop and restart'],
  sleep:['Ask before an agent that works goes to sleep','<strong>Backend</strong> is working.','Stop and sleep'],
  delete:['Ask before a chat without work in progress is deleted','Delete <strong>Backend</strong>? You can restore it in Settings → History.','Delete'],
  deleteProject:['Ask before a project without work in progress is deleted','Delete <strong>Website</strong> with 2 chats? Its files on the disk stay. You can restore the chats in Settings → History.','Delete'],
  emptyArchive:['Ask before an archive is emptied','Delete <strong>3 chats</strong>? You can restore the chats in Settings → History.','Delete']
};

/** sidebar: gives the sidebar of the window, which keeps the choices. */
module.exports = function createQuestionSettings(sidebar) {
  const box = document.createElement('div');
  box.innerHTML = `<h2>Questions</h2><p>Choose when Circus asks for confirmation or offers a bug report.</p>
    <div class="settings-card"><label class="settings-switch"><input type="checkbox" data-question="feedback"><span>Offer a bug report after an internal error or crash</span></label></div>
    <p>When a confirmation below is off, Circus acts at once.</p>
    <div class="settings-with-examples settings-card">${Object.entries(QUESTIONS).map(([key,[label]]) =>
    `<label class="settings-switch"><input type="checkbox" data-question="${key}"><span>${label}</span></label>`).join('')}</div>`;
  const fields = [...box.querySelectorAll('input')];
  for (const field of fields) {
    field.onchange = () => sidebar().setAsks(field.dataset.question,field.checked);
  }
  function paint() {
    for (const field of fields) {
      const {question:key} = field.dataset;
      field.checked = sidebar().asks(key);
      if (key === 'feedback') continue;
      const [,text,yes] = QUESTIONS[key],row = field.closest('label');
      if (!row.querySelector('.example')) row.append(createExample('sidebar',question(text,yes)));
    }
  }
  return {id:'questions',group:'Sidebar',name:'Questions',icon:'Shield',box,paint};
};
module.exports.QUESTIONS = QUESTIONS;
