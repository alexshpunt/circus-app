function launcher(parent) {
  // One empty chat is enough. One with something in it stays as it is.
  const unused = parent.children.findLast(isUnused);
  if (unused) return unused;
  const names = new Set(parent.children.filter(child => !child.gone).map(child => child.name));
  let name = 'New chat';
  for (let n = 2; names.has(name); n++) name = 'New chat '+n;
  return attach(parent,topic(name,parent.path));
}
function startChat(parent) {
  const current = state.selected;
  const chat = current.parent === parent && isUnused(current) ? current : launcher(parent);
  chat.fresh = true;
  selectTopic(chat);
}
// Where a chat for a task goes. isPlace(project): undefined for the top level. here: the choices of the chat on the screen.
function placeFor(isPlace) {
  if (!isPlace) return state.root;
  return descendants(state.root).find(item => item.type === 'group' && isPlace(item)) ?? projectOf(state.selected);
}
// The last launch in the project, if there was one, and on the machine of the task: an agent elsewhere cannot reach the task.
function startFor(isPlace, here) {
  const start = startOf({parent:placeFor(isPlace)});
  if ((start.machine ?? here.machine) !== here.machine) return {...here,from:'user'};
  return start.harness ? start : {...here,folder:start.folder,from:'user'};
}
/** A new chat that sends its first message by itself. work: see startWork in prototype.js. Resolves when its start ended. */
function startWork(isPlace, work, here) {
  const parent = placeFor(isPlace),start = startFor(isPlace,here);
  const chat = attach(parent,topic('New chat',parent.path,start.from === 'user' ? {stored:{state:start}} : undefined));
  const frame = shell.open(chat.id);
  return new Promise(ended => {
    frame.addEventListener('load',() => frame.contentWindow.demo.startWork({...work,ended}),{once:true});
    selectTopic(chat);
  });
}
const formEnd = label => `<div id="validation" class="error" role="alert"></div>
  <div class="actions">${cancel}<button>${label}</button></div>`;
const createFolderMenu = require('folders/index');
function createProject(parent) {
  const draft = {parent};
  let path = '',known;
  showDialog(creationLabel('New project',parent), `<div class="new-look"><label>Name<input type="text" id="new-name" autofocus autocomplete="off"></label>
    ${appearanceControls()}</div>
    <div class="default-folder"><span id="folder-label">Default folder</span>
      <button type="button" id="folder" value="folder" aria-haspopup="menu" aria-expanded="false" aria-labelledby="folder-label folder-name folder-path" title="Only new chats in this project use this folder"><span id="folder-name"></span><span id="folder-path"><bdi dir="ltr"></bdi></span>${chevron()}</button>
      <div class="folder-place"></div></div><p class="known-project" role="status"></p>${formEnd('Create')}`, pressed => {
    if (pressed) return;
    if (known) {
      dialog.close();
      return openProject(known);
    }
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
    // The folder has a project already, so it comes back in place of a copy.
    known = closedProjectAt(path,machine);
    $('.new-look').hidden = !!known;
    $('#validation').textContent = '';
    $('.known-project').textContent = known ? `${known.name} is the closed project of this folder. It comes back with its instructions, memory and tasks.` : '';
    $('.actions button:last-child').textContent = known ? 'Open Project' : 'Create';
  }
  choose(path);
  button.onclick = () => pickFolder({at:button,button,machine,automatic,current:path,start:folderAround(draft),choose});
}
