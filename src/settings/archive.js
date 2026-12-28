// Settings → Archive: whether × keeps a closed chat or project in the archive, or removes it at once.

/** sidebar: gives the sidebar of the window, which has the choice for all windows. */
module.exports = function createArchiveSettings(sidebar) {
  const box = document.createElement('div');
  box.innerHTML = `<h2>Archive</h2>
    <label class="settings-switch"><input type="checkbox">Keep closed chats and projects in the archive</label>
    <p>Off: × removes a chat or a project from Circus at once, without Undo. The archive keeps what is in it already.</p>
    <p>The files on the disk stay, and the agents keep their own copies of the sessions.</p>`;
  const field = box.querySelector('input');
  field.onchange = () => sidebar().setKeepsClosed(field.checked);
  return {id:'archive',group:'Sidebar',name:'Archive',icon:'Document folder',box,paint() { field.checked = sidebar().keepsClosed(); }};
};
