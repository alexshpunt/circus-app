// One recorder moves between rows. The other keys of Circus must not run while it has focus.
const shortcuts = require('shortcuts');
const {chevron} = require('chevron');
const {reveal} = require('reveal');

module.exports = function createShortcuts() {
  const box = document.createElement('div');
  box.innerHTML = '<h2>Shortcuts</h2><p>Choose a shortcut to change it on this computer.</p>';
  const more = document.createElement('div');
  more.className = 'settings-more';
  more.innerHTML = `<form class="settings-block">
    <input type="text" readonly aria-label="New shortcut">
    <p class="settings-error" role="alert" hidden></p>
    <div class="settings-actions"><button type="button" class="minibtn" title="Remove this shortcut">Disable</button>
    <button type="button" class="minibtn" title="Restore the default shortcuts">Reset</button>
    <button type="button" class="minibtn" title="Keep the current shortcut (Esc)">Cancel</button>
    <button class="mainbtn" title="Use the new shortcut">Apply</button></div></form>`;
  const form = more.firstElementChild,field = form.querySelector('input'),error = form.querySelector('p');
  const [disable,reset,cancel,apply] = form.querySelectorAll('button');
  let current,value;
  function close() {
    more.remove();
    current.button.setAttribute('aria-expanded','false');
    current.button.focus({preventScroll:true});
    current = undefined;
  }
  function report(message) {
    error.textContent = message;
    error.hidden = !message;
    apply.disabled = !value || !!message;
    if (message) reveal(more);
  }
  function save(next) {
    const message = shortcuts.save(current.id,next);
    if (message) report(message);
    else close();
  }
  function record(next) {
    value = field.value = next;
    report(shortcuts.problem(current.id,next));
  }
  disable.onclick = () => save('');
  reset.onclick = () => save(undefined);
  cancel.onclick = close;
  form.onsubmit = event => {
    event.preventDefault();
    if (!apply.disabled) save(value);
  };
  window.addEventListener('keydown',event => {
    if (!more.contains(event.target)) return;
    if (event.key === 'Escape' && !event.ctrlKey && !event.altKey && !event.metaKey) close();
    else {
      if (event.target !== field || event.key === 'Tab' && !event.ctrlKey && !event.altKey) return;
      const next = shortcuts.chord(event);
      if (next) record(next);
    }
    event.preventDefault();
    event.stopImmediatePropagation();
  },true);
  field.onclick = event => {
    if (current.mouse && event.detail) record(shortcuts.gesture(event));
  };

  const rows = [];
  function open(entry) {
    if (current) close();
    current = entry;
    entry.button.setAttribute('aria-expanded','true');
    entry.row.append(more);
    disable.disabled = !shortcuts.key(entry.id);
    field.placeholder = entry.mouse ? 'Hold Ctrl, Alt or Shift and click here' : 'Press a key combination';
    field.value = value = '';
    report('');
    field.focus({preventScroll:true});
    reveal(entry.row);
  }
  function paint() {
    if (!rows.length) {
      let group,card;
      for (const command of shortcuts.commands) {
        if (group !== command.group) {
          group = command.group;
          box.insertAdjacentHTML('beforeend',`<h3>${group}</h3><ul class="settings-card"></ul>`);
          card = box.lastElementChild;
        }
        const row = document.createElement('li');
        row.className = 'settings-line';
        row.dataset.shortcut = command.id;
        row.innerHTML = `<span class="settings-what">${command.name}</span><div><button class="minibtn"
          title="Change shortcut: ${command.name}" aria-expanded="false"><span></span>${chevron()}</button></div>`;
        const button = row.querySelector('button'),entry = {row,button,id:command.id,mouse:group === 'Comments'};
        button.onclick = () => open(entry);
        rows.push(entry);
        card.append(row);
      }
    }
    for (const {id,button} of rows) button.firstElementChild.textContent = shortcuts.keys(id).join(' / ') || 'Not set';
  }
  shortcuts.watch(() => {if (rows.length) paint()});
  return {id:'shortcuts',name:'Shortcuts',group:'App',icon:'Laptop',known:() => true,needsKeys:true,box,paint};
};
