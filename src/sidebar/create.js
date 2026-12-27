function launcher(parent) {
  // Keep the draft and its frame, but only show the selected launcher in the tree.
  const draft = parent.children.findLast(isLauncher);
  if (draft) return draft;
  const names = new Set(parent.children.map(child => child.name));
  let name = 'New chat';
  for (let n = 2; names.has(name); n++) name = 'New chat '+n;
  return attach(parent,topic(name,parent.path));
}
function startChat(parent) {
  const current = state.selected;
  const chat = current.parent === parent && isLauncher(current) ? current : launcher(parent);
  chat.fresh = true;
  selectTopic(chat);
}
function folderInput(path) {
  return `<label>Folder path<input type="text" id="folder" value="${esc(path)}" placeholder="Automatic" list="samples" autocomplete="off"></label>
    <datalist id="samples">${sampleFolders.map(folder => `<option>${folder}</option>`).join('')}</datalist>`;
}
function checkFolder(form) {
  const input = form.querySelector('#folder');
  const path = input.value.trim();
  if (!path || /^(?:[a-z]:)?[\\/]/i.test(path)) return path;
  input.closest('details')?.setAttribute('open','');
  form.querySelector('#validation').textContent = 'Enter a full path such as /work/design or leave it empty.';
  input.focus();
  return null;
}
const formEnd = label => `<div id="validation" class="error" role="alert"></div>
  <div class="actions">${cancel}<button>${label}</button></div>`;
function createProject(parent) {
  const draft = {parent};
  showDialog(creationLabel('New project',parent), `<label>Name<input type="text" id="new-name" autofocus autocomplete="off"></label>
    ${appearanceControls(draft)}
    <details><summary><span>Default folder</span>${chevron()}</summary>
      <div class="opened">${folderInput('')}<p>Optional. Only new chats in this project use this folder.</p></div>
    </details>${formEnd('Create')}`, () => {
    const name = $('#new-name').value.trim();
    if (!name) {
      $('#validation').textContent = 'Enter a name.';
      $('#new-name').focus();
      return;
    }
    const path = checkFolder(dialog);
    if (path === null) return;
    const project = group(name);
    project.appearance = readAppearance();
    dialog.close();
    project.path = path;
    render(attach(parent,project));
  });
  previewAppearance(draft);
  $('#folder').oninput = event => {
    const path = event.target.value.trim();
    dialog.querySelector('summary span').textContent = 'Default folder' + (path ? ' · '+path : '');
  };
}
watch(dialog);
