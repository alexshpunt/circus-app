// The menu of a project. Each of its rows does one thing: the name changes in the row of the project, the look in a
// small card next to it and the folder in the menu for all folders. The window with all choices in create.js is only
// for a new project.
let renaming;

function projectMenu(project) {
  const look = projectAppearance(project);
  return [
    {head:project.name,icon:projectIcon(look),color:colorValue(look.color)},
    ...(isPhone ? [
      {name:'New Chat',icon:icon('chat'),run:() => startChat(project)},
      {name:'New Tab',icon:icon('tab'),run:() => openNewTab(project)},
      {name:'New Project',icon:icon('project'),run:() => createProject(project)}
    ] : []),
    ...newClownRow(project),
    {name:'Rename',id:'renameRow',key:require('shortcuts').key('renameRow'),icon:actionIcon('rename'),run:() => renameProject(project)},
    {name:'Change Icon',icon:projectIcon(look),run:() => changeProjectIcon(project)},
    {name:'Change Color',icon:actionIcon('palette'),run:() => changeProjectColor(project)},
    {name:'Set Default Folder',value:project.path?.match(/[^\\/]+(?=[\\/]*$)/)?.[0] ?? 'Automatic',icon:actionIcon('folder'),run:() => changeFolder(project)},
    {name:'Instructions…',icon:actionIcon('document'),run:() => chat().demo.openSettings('projects',project.id)},
    privateRow(project),
    ...visibilityRow(project),
    {},
    {name:'Close Project',icon:require('cross').cross,off:!canClose(project),run:() => askToCloseProject(project)}
  ];
}

/** The name turns into a field in its place. Enter or a press elsewhere keeps the new name, Escape the old one. */
function renameProject(project) {
  closePiece();
  const input = document.createElement('input');
  Object.assign(input,{type:'text',value:project.name,autocomplete:'off',spellcheck:false});
  input.setAttribute('aria-label','Project name');
  input.onblur = () => {if (!renaming?.moves) finishRename(true)};
  input.onkeydown = event => {
    event.stopPropagation();
    if (event.isComposing || !['Enter','Escape'].includes(event.key)) return;
    event.preventDefault();
    finishRename(event.key === 'Enter',project);
  };
  renaming = {project,input};
  render();
  input.select();
}
function finishRename(keep, focus) {
  if (!renaming) return;
  const {project,input} = renaming;
  renaming = null;
  if (keep) operation('Rename');
  if (keep) project.name = input.value.trim() || project.name;
  render(focus);
}
// The tree can be drawn again while the user types. The same field goes into the new row, with its text and caret.
function keepRename(draw) {
  if (!renaming) return draw();
  const {project,input} = renaming,{selectionStart,selectionEnd} = input;
  renaming.moves = true;
  draw();
  const button = tree.querySelector(`.row[data-id="${project.id}"] .primary`);
  if (!button) return renaming = null;
  const line = document.createElement('div');
  line.className = 'primary renaming';
  line.append(button.querySelector('.project-icon'),input);
  button.replaceWith(line);
  input.focus({preventScroll:true});
  input.setSelectionRange(selectionStart,selectionEnd);
  renaming.moves = false;
}

// The project itself shows each choice at once, so the cards need no preview and no Save.
function setAppearance(project, change) {
  operation('Change look');
  project.appearance = {...projectAppearance(project),custom:true,...change};
  render();
}
function putBack(project) {
  const before = project.appearance;
  return () => {
    operation('Change look');
    project.appearance = before;
    render();
  };
}
function changeProjectIcon(project) {
  const picker = projectIconPicker({icon:projectAppearance(project).icon,
    choose:icon => setAppearance(project,{icon}),toggled:() => placeAtRow(box,project)});
  const box = openPiece(project,{label:'Change icon',content:picker.element,undo:putBack(project)});
  box.querySelector('input:checked').focus();
}
function changeProjectColor(project) {
  const choice = projectColorChoice({color:projectAppearance(project).color,toggled:() => placeAtRow(box,project),
    choose(color) {
      operation('Change look');
      project.appearance = {...projectAppearance(project),custom:true,color};
      // The color changes with each move in the picker. To draw the whole list each time would be slow.
      const card = tree.querySelector(`.row[data-id="${project.id}"]`)?.closest('.project');
      card?.style.setProperty('--local-tint',colorValue(color));
    }});
  const box = openPiece(project,{label:'Change color',content:choice.element,undo:putBack(project)});
  box.querySelector('input:checked,.custom-color.chosen').focus();
}
let pickProjectFolder;
function changeFolder(project) {
  pickProjectFolder ??= createFolderMenu({root:workspace.body,page:shell.page,folders});
  pickProjectFolder({at:tree.querySelector(`.row[data-id="${project.id}"]`),machine:machineOf(project),automatic:automaticFolder(project),current:project.path,start:folderAround(project),
    choose(path) {
      changeDefaultFolder(project,path);
      patchAgents();
    }});
}
