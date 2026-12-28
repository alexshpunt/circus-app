// Settings → Questions: what the sidebar asks before it acts. "Don't ask again" in a question turns it off,
// and here the user turns it on again. The question before an agent at work closes has no switch.
const QUESTIONS = {
  restart:'Ask before a restart while the agent works',
  sleep:'Ask before an agent that works goes to sleep',
  delete:'Ask before a chat without work in progress is deleted',
  deleteProject:'Ask before a project without work in progress is deleted',
  emptyArchive:'Ask before an archive is emptied'
};

/** sidebar: gives the sidebar of the window, which keeps the choices. */
module.exports = function createQuestionSettings(sidebar) {
  const box = document.createElement('div');
  box.innerHTML = '<h2>Questions</h2>'+Object.entries(QUESTIONS)
    .map(([key,label]) => `<label class="settings-switch"><input type="checkbox" data-question="${key}">${label}</label>`).join('');
  const fields = [...box.querySelectorAll('input')];
  for (const field of fields) field.onchange = () => sidebar().setAsks(field.dataset.question,field.checked);
  function paint() {
    for (const field of fields) field.checked = sidebar().asks(field.dataset.question);
  }
  return {id:'questions',group:'Sidebar',name:'Questions',icon:'Shield',box,paint};
};
