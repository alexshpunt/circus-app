// Settings → Extensions: a switch for each extension, the built-in ones first.

/** list: returns [{name, title}]. */
module.exports = function createExtensionSettings({list,switches,esc,toast}) {
  const box = document.createElement('div');
  box.innerHTML = `<h2>Extensions</h2>
    <p>An extension adds something to the window, and its package can also give the agent a tool. Off removes it from all chats.</p>
    <div class="settings-extensions"></div>`;
  const rows = box.querySelector('.settings-extensions');
  rows.onchange = ({target}) => {
    switches.set(target.dataset.extension,target.checked).catch(error => toast(`The settings were not saved: ${error.message}`));
  };
  function paint() {
    const html = list().map(({name,title}) =>
      `<label class="settings-switch"><input type="checkbox" data-extension="${esc(name)}">${esc(title)}</label>`).join('');
    if (rows.shown !== html) rows.innerHTML = rows.shown = html;
    for (const field of rows.querySelectorAll('input')) field.checked = switches.isOn(field.dataset.extension);
  }
  return {id:'extensions',group:'Chat',name:'Extensions',icon:'Puzzle piece',box,paint,known:() => true};
};
