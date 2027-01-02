// A tab of the tree without an agent, such as the tasks of a project or a browser. It is a row like a chat, with `view`:
// {of: the view that it opened first, icon}. Its page is only the side panel over the whole view, see panels/alone.js.
const NO_VIEW = {of:'',icon:'window'},NO_NAME = 'New tab';
function openNewTab(parent) {
  // One empty tab is enough.
  const tab = parent.children.find(child => isEmptyTab(child) && !child.parked && !shell.isNamed(child))
    ?? attach(parent,topic(NO_NAME,parent.path,{view:{...NO_VIEW}}));
  tab.fresh = true;
  selectTopic(tab);
}
/** The page tells its first view: {of, icon, name}, or nothing without one. The row takes the name, unless the user gave one. */
function showsView(item, view) {
  if (!item.view || !get(item.id)) return;
  const {of,icon,name} = view ?? {...NO_VIEW,name:NO_NAME},renames = !shell.isNamed(item) && name !== item.name;
  if (!renames && item.view.of === of && item.view.icon === icon) return;
  item.view = {of,icon};
  if (renames) item.name = name;
  render();
}
const tabMenu = item => [
  {head:item.name,icon:chatIcon(item),color:colorValue(item.appearance?.color)},
  {name:'Rename',id:'renameRow',key:require('shortcuts').key('renameRow'),icon:actionIcon('rename'),run:() => renameChat(item)},
  {name:'Change Icon',icon:chatIcon(item),run:() => changeChatIcon(item)},
  {name:'Change Color',icon:actionIcon('palette'),run:() => changeChatColor(item)},
  {},
  {name:'Close',icon:require('cross').cross,run:() => closeTab(item)}
];
/** The row goes for good, without an archive. No agent runs in it. */
function removeAtOnce(item) {
  if (!get(item.id)) return;
  forgetMove();
  const isSelected = state.selected === item,near = isSelected && neighbor(item,[item]),next = workspace.drop(item.id);
  if (!isSelected) return withoutRow(item,() => removeChat(item));
  selectTopic(next ? get(next) : near ?? launcher(state.root));
  removeChat(item);
  render();
}
// A tab has nothing to bring back, so it goes at once. Only terminals of the user in it can run.
function closeTab(item) {
  const run = () => removeAtOnce(item);
  if (!windows.get(item)?.demo?.terminals().some(({isOwn,isRunning}) => isOwn && isRunning)) return run();
  ask({item,key:'closeTab',label:'Close tab',yes:'Close',run,text:`Your terminals in <strong>${esc(item.name)}</strong> end.`});
}
