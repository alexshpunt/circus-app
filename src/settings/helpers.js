// Settings → Helpers: how a folded chat in the sidebar shows the helpers that its agent started.
const {createExamples} = require('settings/examples');
const {tree,lined,stacked,calls} = require('sidebar/samples');
const helpers = [['codex','working'],['pi','needs'],['claude','']],call = calls('needs','1 needs you');

/** sidebar: gives the sidebar of the window, which has the choice for all windows. */
module.exports = function createHelperSettings(sidebar) {
  const box = document.createElement('div');
  box.innerHTML = `<h2>Helpers</h2>
    <p>The helpers that an agent started stand under its chat. Second line: a press on an icon opens this helper. Stack of cards: a press on an edge shows all helpers.</p>`;
  const looks = createExamples({label:'A folded chat with three helpers',place:'sidebar',options:() => [
    {value:'line',name:'Second line',html:tree(lined('Backend','claude',helpers,{word:call}))},
    {value:'stack',name:'Stack of cards',html:tree(stacked('Backend','claude',3,['needs','working'],call))}
  ],choose(value) {
    sidebar().setHelperLook(value);
    paint();
  }});
  box.insertAdjacentHTML('beforeend','<div class="settings-card"><div class="settings-block"></div></div>');
  box.querySelector('.settings-block').append(looks.box);
  const paint = () => looks.show(sidebar().helperLook());
  return {id:'helpers',group:'Sidebar',name:'Helpers',icon:'Agents',box,paint};
};
