// Settings → Archive: whether × and the menus of the chats and projects archive, or only delete.
const {createExamples} = require('settings/examples');
const {tree,chat,archive,notice} = require('sidebar/samples');
const website = () => chat('Website','codex',{current:true});

/** sidebar: gives the sidebar of the window, which has the choice for all windows. */
module.exports = function createArchiveSettings(sidebar) {
  const box = document.createElement('div');
  box.innerHTML = '<h2>Archive</h2><p>What × and the menu of a chat or a project do.</p>';
  const choices = createExamples({label:'After you close the chat Backend',place:'sidebar',options:() => [
    {value:'keep',name:'Keep closed chats and projects',html:tree(website() + archive(chat('Backend','claude',{awake:false,parked:true}))) + notice('“Backend” archived','Undo')},
    {value:'delete',name:'Delete them at once',html:tree(website())}
  ],choose(value) {
    sidebar().setKeepsClosed(value === 'keep');
    paint();
  }});
  box.insertAdjacentHTML('beforeend','<div class="settings-card"><div class="settings-block"></div></div>');
  box.querySelector('.settings-block').append(choices.box);
  box.insertAdjacentHTML('beforeend',`<p class="settings-foot">Without the archive, × on a chat and the menu of a chat or a project only delete, without Undo. The archive keeps what is in it already.</p>
    <p class="settings-foot">The files on the disk stay, and the agents keep their own copies of the sessions.</p>`);
  const paint = () => choices.show(sidebar().keepsClosed() ? 'keep' : 'delete');
  return {id:'archive',group:'Sidebar',name:'Archive',icon:'Document folder',box,paint};
};
