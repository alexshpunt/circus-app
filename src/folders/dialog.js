// Finds a folder on another machine. The dialog of Windows sees only this computer, and there Circus uses it, see
// folders/index. The path and the list are one: a name in the list goes into the path, and a typed
// name filters the list.
const createPrompt = require('prompt-dialog');
const actionIcon = require('action-icons');
const {wholeOf,partsOf,bare,asFolder,above} = require('folders/paths');
const escape = text => String(text).replace(/[&<>"]/g,char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[char]);

/** root: the place of the dialog in the page. Returns open({machine,start,choose}). start: the folder to open. */
module.exports = function createFolderDialog({root,folders}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'folder-dialog';
  root.append(dialog);
  const prompt = createPrompt(dialog);
  const at = selector => dialog.querySelector(selector);
  let machine,choose,shown,found,problem,turn = 0;

  function open(options) {
    ({machine,choose} = options);
    const title = 'Folder on ' + folders.nameOf(machine);
    dialog.setAttribute('aria-label',title);
    prompt(title,`<input type="text" aria-label="Folder path" autofocus autocomplete="off" spellcheck="false">
      <div class="folder-view"><div class="folder-list" role="group" aria-label="Folders"></div><div class="error" role="alert"></div></div>
      <div class="actions"><button type="button" value="cancel" title="Close without a change (Esc)">Cancel</button><button title="Use the folder in the field (Enter)">Choose</button></div>`,
    folder => folder ? enter(folder) : accept());
    at('input').oninput = show;
    enter(asFolder(options.start || '~'));
  }
  function enter(folder) {
    const input = at('input');
    input.value = folder;
    input.focus();
    input.setSelectionRange(folder.length,folder.length);
    // The end of a long path says more than its start.
    input.scrollLeft = input.scrollWidth;
    if (problem) shown = undefined;
    show();
  }
  const say = text => {at('.error').textContent = text};

  async function show() {
    say('');
    const {folder} = partsOf(wholeOf(at('input').value));
    if (folder === shown) return draw();
    const mine = ++turn;
    shown = folder;
    found = undefined;
    problem = '';
    draw();
    try {
      const answer = await folders.look(machine,folder);
      if (mine === turn) found = answer;
    } catch (error) {
      if (mine === turn) problem = error.message;
    }
    if (mine === turn) draw();
  }
  function draw() {
    const list = at('.folder-list'),note = text => `<p>${escape(text)}</p>`;
    if (problem) list.innerHTML = note(problem) + row(shown,'Try again','Read this folder again','');
    else if (found === undefined) list.innerHTML = note('Loading…');
    else if (!found) list.innerHTML = note('There is no such folder');
    else {
      const {start} = partsOf(wholeOf(at('input').value)),wanted = start.toLowerCase(),top = above(shown,found.path);
      const names = found.folders.filter(name => name.toLowerCase().includes(wanted) && (!name.startsWith('.') || start.startsWith('.')));
      list.innerHTML = (top ? row(asFolder(top),'..','Up to ' + bare(top)) : '')
        + names.map(name => row(asFolder(shown + name),name,name)).join('')
        + (names.length ? '' : note(start ? 'No folder here has this name' : 'No folders here'));
    }
    list.scrollTop = 0;
  }
  const row = (folder,name,title,icon = actionIcon('folder')) => `<button type="button" value="${escape(folder)}" title="${escape(title)}">${icon}<span>${escape(name)}</span></button>`;

  async function accept() {
    const path = wholeOf(at('input').value),{start} = partsOf(path);
    const last = at('.actions button:last-child');
    if (last.disabled) return;
    let there = !!found && (!start || found.folders.includes(start));
    if (!there) {
      last.disabled = true;
      last.textContent = 'Looking…';
      let reason = 'There is no such folder on ' + folders.nameOf(machine);
      try {
        there = await folders.look(machine,path);
      } catch (error) {
        reason = error.message;
      }
      // The user closed the dialog.
      if (!dialog.open || !last.isConnected) return;
      last.disabled = false;
      last.textContent = 'Choose';
      // The user typed on.
      if (wholeOf(at('input').value) !== path) return;
      if (!there) {
        say(reason);
        return at('input').focus();
      }
    }
    dialog.close();
    choose(bare(path));
  }

  dialog.addEventListener('keydown',event => {
    // The page around the dialog has keys of its own, and the dialog can be in another one.
    event.stopPropagation();
    const step = {ArrowDown:1,ArrowUp:-1}[event.key];
    if (!step || event.target.closest('.actions')) return;
    event.preventDefault();
    const places = [at('input'),...dialog.querySelectorAll('.folder-list button')];
    places[Math.max(0,Math.min(places.length - 1,places.indexOf(event.target) + step))].focus();
  });
  dialog.addEventListener('click',event => event.stopPropagation());
  dialog.addEventListener('close',() => {
    turn++;
    shown = undefined;
    problem = '';
    // The gradients of an icon have fixed names. In a closed dialog they would take the color from the same icon elsewhere.
    dialog.replaceChildren();
  });
  return open;
};
