// Settings → Clowns: the moving figure of a clown in its chat.
/** sidebar: gives the sidebar of the window, which has the choice for all windows. */
module.exports = function createClownSettings(sidebar) {
  const box = document.createElement('div');
  box.innerHTML = `<h2>Clowns</h2>
    <label class="settings-switch"><input type="checkbox"><span>Show a clown as a moving figure in its chat</span></label>
    <p>The figure shows what the clown does: it runs on its ball while it works, and it falls when something fails. If your system reduces motion, it stands still.</p>`;
  const field = box.querySelector('input');
  field.onchange = () => sidebar().setClownFigure(field.checked ? 'on' : 'off');
  return {id:'clowns',group:'Chat',name:'Clowns',icon:'Bot',box,paint() {field.checked = sidebar().clownFigure() === 'on'}};
};
