// Settings → Projects: whether a folded project in the sidebar shows its chats.
const {createExamples} = require('settings/examples');
const {tree,project,linedProject,calls} = require('sidebar/samples');
const chats = [['claude','working'],['codex','needs'],['pi','done']];

/** sidebar: gives the sidebar of the window, which has the choice for all windows. */
module.exports = function createProjectSettings(sidebar) {
  const box = document.createElement('div');
  box.innerHTML = `<h2>Projects</h2>
    <p>A folded project can show its active chats in a second line: those that work, need you, failed or finished something new. A press on an icon opens this chat, and the project stays folded. With the name only, the row has the light of its most urgent chat.</p>`;
  const looks = createExamples({label:'A folded project with three active chats',place:'sidebar',options:() => [
    {value:'line',name:'Second line',html:tree(linedProject('Website',chats,{word:calls('needs','1 needs you')}))},
    {value:'name',name:'Name only',html:tree(project('Website',{state:'needs'}))}
  ],choose(value) {
    sidebar().setProjectLook(value);
    paint();
  }});
  box.insertAdjacentHTML('beforeend','<div class="settings-card"><div class="settings-block"></div></div>');
  box.querySelector('.settings-block').append(looks.box);
  const paint = () => looks.show(sidebar().projectLook());
  return {id:'projects',group:'Sidebar',name:'Projects',icon:'Folder',box,paint};
};
