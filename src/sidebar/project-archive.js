// One press closes a project with everything in it, as it closes a chat. It goes as one row to the archive of its place,
// and from there it comes back as it was or goes for good.
const isClosed = place => place.type === 'group' && place.parked;
// The chats that Circus still holds for a project, also those in the archives inside it.
const chatsIn = project => [...topics(project),...topics(project,true)];
const chatCount = count => count === 1 ? '1 chat' : count+' chats';

function projectAction(project) {
  // A chat that is being made or stops right now cannot close.
  if (descendants(project).some(chat => chat.launching || chat.forking || stopping.has(chat))) return '';
  if (project.parked) return action('delete','Delete '+project.name);
  return action('park',closeWord()+' '+project.name+(topics(project).length ? ' with its chats' : ''));
}
// Answers whether all agents stopped.
async function archiveProject(project) {
  const {selected} = state,inside = descendants(project).filter(item => !item.parked),chats = topics(project);
  const stops = chats.filter(chat => chat.awake).map(stopAgent);
  // What was in the archive of the project before stays there when the project comes back.
  for (const item of inside) item.closedWith = project.id;
  putAway(project,[project,...inside]);
  if (!leaving.has(project)) offerUndo({chats:inside,restore() {
    reopen(project);
    if (inside.includes(selected)) selectTopic(selected);
    else render(project);
  }},`Archived ${project.name}${chats.length ? ' and '+chatCount(chats.length) : ''}`);
  return (await Promise.all(stops)).every(Boolean);
}
// The agents sleep until a message wakes them.
function reopen(project) {
  project.parked = false;
  for (const item of descendants(project)) {
    if (item.closedWith !== project.id) continue;
    item.parked = false;
    delete item.closedWith;
  }
}
function reopenAround(item) {
  for (const place of ancestors(item)) if (isClosed(place)) reopen(place);
}
function restoreProject(project) {
  forgetMove();
  reopen(project);
  render(project);
}
const workIn = (project, busy) => `${chatCount(busy)} of <strong>${esc(project.name)}</strong> ${busy === 1 ? 'has' : 'have'} work in progress.`;
function closeProject(project) {
  // What the user put into its archive earlier must not go without a word.
  if (!keepsClosed() && topics(project,true).length) return askToDeleteProject(project);
  const busy = topics(project).filter(busyWith).length,run = () => keepsClosed() ? archiveProject(project) : deleteProject(project);
  if (!busy) return run();
  ask({item:project,key:'archive',label:closeWord()+' project',text:workIn(project,busy),
    yes:'Stop and '+closeWord().toLowerCase(),run});
}
// As with a chat: its agents stop first, and one that does not stop brings it back.
async function deleteProject(project) {
  if (!project.parked && !await leave(project,archiveProject)) return;
  // The user took it back while its agents stopped.
  if (!project.parked) return;
  withoutRow(project,() => {
    forgetMove();
    removeProject(project);
  });
}
function removeProject(project) {
  const chats = descendants(project).filter(item => item.type === 'topic'),main = chats.find(chat => chat.main);
  for (const chat of chats) {
    // An empty first chat has nothing to delete.
    if (chat === main && !chat.harness) continue;
    windows.delete(chat);
    shell.remove(chat);
  }
  project.parent.children.splice(project.parent.children.indexOf(project),1);
  if (main) keepMain(main);
}
// The first chat holds the sidebar of the window, so it stays in the tree, out of sight if it was used.
function keepMain(main) {
  delete main.closedWith;
  main.children = [];
  main.parked = main.gone = !!main.harness;
  attach(state.root,main);
}
function askToDeleteProject(project) {
  const name = `<strong>${esc(project.name)}</strong>`,chats = chatsIn(project),busy = topics(project).filter(busyWith).length;
  const what = `Delete ${busy ? 'it' : name}${chats.length ? ' with '+chatCount(chats.length) : ''}`;
  ask({item:project,key:'deleteProject',label:'Delete project',yes:'Delete',run:() => deleteProject(project),
    text:(busy ? workIn(project,busy)+' ' : '') + (chats.some(shell.isReal)
      ? `${what} from Circus? Its files on the disk stay, and the agents keep their own copies of the sessions.`
      : `${what} for good? Its files on the disk stay.`)});
}
