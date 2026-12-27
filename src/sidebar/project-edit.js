// The menu of a project. Each of its rows does one thing: the name changes in the row of the project, the look and the
// folder in a small card next to it. The window with all choices in create.js is only for a new project.
let renaming;

function projectMenu(project) {
  const look = projectAppearance(project),color = projectColors[look.color];
  // Each icon shows what is set now.
  return [
    {head:project.name,icon:projectIcon(look),color},
    {name:'Rename',key:'F2',icon:actionIcon('rename'),run:() => renameProject(project)},
    {name:'Change Icon',icon:projectIcon(look),run:() => changeLook(project,'Change icon',iconChoices)},
    {name:'Change Color',icon:`<span class="color-dot" style="background:${color}"></span>`,run:() => changeLook(project,'Change color',look => colorChoices(look) + tintChoice(look))},
    {name:'Set Default Folder',value:project.path?.match(/[^\\/]+(?=[\\/]*$)/)?.[0] ?? 'Automatic',icon:actionIcon('folder'),run:() => changeFolder(project)},
    {},
    {name:'Delete',danger:true,icon:actionIcon('trash'),off:!projectAction(project),run:() => askToDeleteProject(project)}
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

// The project itself shows each choice at once, so the card needs no preview and no Save.
function changeLook(project, label, choices) {
  const before = project.appearance;
  const show = appearance => {
    project.appearance = appearance;
    render();
  };
  const box = openPiece(project,{label,content:choices(projectAppearance(project)),undo:() => show(before)});
  box.addEventListener('change',({target:{name,value,checked}}) =>
    show({...projectAppearance(project),custom:true,[name]:name === 'tint' ? checked : value}));
  box.querySelector('input:checked').focus();
}
function changeFolder(project) {
  const box = openPiece(project,{
    label:'Set default folder',
    content:folderInput(project.path)+`<p>Only new chats in this project use this folder. Leave it empty for automatic setup.</p>
      <div id="validation" class="error" role="alert"></div>`,
    keep() {
      const path = checkFolder(box);
      if (path === null) return false;
      changeDefaultFolder(project,path);
      return true;
    }
  });
  box.querySelector('input').select();
}
