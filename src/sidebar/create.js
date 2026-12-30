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
const formEnd = label => `<div id="validation" class="error" role="alert"></div>
  <div class="actions">${cancel}<button>${label}</button></div>`;
const createFolderMenu = require('folders/index');
function createProject(parent) {
  const draft = {parent};
  let path = '';
  showDialog(creationLabel('New project',parent), `<label>Name<input type="text" id="new-name" autofocus autocomplete="off"></label>
    ${appearanceControls()}
    <div class="default-folder"><span id="folder-label">Default folder</span>
      <button type="button" id="folder" value="folder" aria-haspopup="menu" aria-expanded="false" aria-labelledby="folder-label folder-name folder-path" title="Only new chats in this project use this folder"><span id="folder-name"></span><span id="folder-path"><bdi dir="ltr"></bdi></span>${chevron()}</button>
      <div class="folder-place"></div></div>${formEnd('Create')}`, pressed => {
    if (pressed) return;
    const name = $('#new-name').value.trim();
    if (!name) {
      $('#validation').textContent = 'Enter a name.';
      $('#new-name').focus();
      return;
    }
    const project = group(name);
    project.appearance = chosenLook();
    dialog.close();
    project.path = path;
    operation('New project');
    render(attach(parent,project));
  });
  const chosenLook = chooseAppearance();
  // The dialog is modal, so the menu stands in it. A press on a row is no press on a button of the dialog.
  const place = $('.folder-place'),pickFolder = createFolderMenu({root:place,page:shell.page,folders}),button = $('#folder');
  place.onclick = event => event.stopPropagation();
  const machine = machineOf(draft),automatic = automaticFolder(draft);
  function choose(chosen) {
    path = chosen;
    $('#folder-name').textContent = path || 'Automatic';
    $('#folder-path').hidden = !!path;
    $('#folder-path bdi').textContent = folders.wholeHome(automatic,machine);
  }
  choose(path);
  button.onclick = () => pickFolder({at:button,button,machine,automatic,current:path,start:folderAround(draft),choose});
}
