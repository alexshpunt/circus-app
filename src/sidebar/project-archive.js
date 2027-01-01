// Archive in the menu of a project closes it with everything in it, as it closes a chat. It goes as one row to the archive of its place,
// and from there it comes back as it was or goes for good.
const isClosed = place => place.type === 'group' && place.parked;
// A chat that goes for good is out of sight already, so it does not count.
const isLeaving = chat => [chat,...ancestors(chat)].some(item => leaving.has(item));
const archivedIn = project => topics(project,true).filter(chat => !isLeaving(chat));
// The chats that Circus still holds for a project, also those in the archives inside it.
const chatsIn = project => [...topics(project),...archivedIn(project)];
// The agents in a project that stop right now, also those of chats that were closed a moment ago.
const stopsIn = project => descendants(project).map(chat => stopping.get(chat)).filter(Boolean);
const chatCount = count => count === 1 ? '1 chat' : count+' chats';

// A chat that is being made cannot close. One that stops can: its row is often gone already, and the project waits for it.
const canClose = project => !descendants(project).some(chat => chat.launching || chat.forking);
// Answers whether all agents stopped.
async function archiveProject(project) {
  const {selected} = state,inside = descendants(project).filter(item => !item.parked),chats = topics(project);
  chats.filter(chat => chat.awake).forEach(stopAgent);
  const stops = stopsIn(project);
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
  operation('Restore');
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
/** The clowns of a project stand in the panel of the clowns, so a question about the project names them. */
function clownsOf(project, what) {
  const names = topics(project).filter(chat => isClown(chat) && !chat.gone).map(chat => `<strong>${esc(chat.name)}</strong>`);
  if (!names.length) return '';
  const list = [names.slice(0,-1).join(', '),names.at(-1)].filter(Boolean).join(' and ');
  return names.length === 1 ? `Its clown ${list}, which stands in Clowns, ${what.one}.` : `Its clowns ${list}, which stand in Clowns, ${what.many}.`;
}
const routinesIn = project => topics(project).reduce((sum, chat) => sum + activeRoutines(chat),0);
function closeProject(project) {
  const busy = activeIn(project).length,routines = routinesIn(project);
  if (!busy && !routines) return archiveProject(project);
  const text = [busy && workIn(project,busy),clownsOf(project,{one:'goes to the archive too',many:'go to the archive too'}),routines && `${routines === 1 ? 'A routine' : routines+' routines'} of its clowns ${routines === 1 ? 'does' : 'do'} not start until you restore <strong>${esc(project.name)}</strong>.`].filter(Boolean).join(' ');
  ask({item:project,label:'Archive project',text,yes:busy ? 'Stop and archive' : 'Archive',
    run:unlessNewWork(project,closeProject,() => archiveProject(project))});
}
// As with a chat: its agents stop first, and one that does not stop brings it back.
async function deleteProject(project) {
  if (!project.parked) {
    if (!await leave(project,archiveProject)) return;
  } else if (!(await Promise.all(stopsIn(project))).every(Boolean)) return;
  // The user took it back while its agents stopped, or it went already.
  if (!project.parked || !get(project.id)) return;
  withoutRow(project,() => {
    forgetMove();
    removeProject(project);
  });
}
function removeProject(project) {
  operation('Delete');
  removed(project);
  const chats = descendants(project).filter(item => item.type === 'topic'),main = chats.find(chat => chat.main);
  keepDeleted(chats.filter(chat => chat !== main || chat.harness));
  for (const chat of chats) {
    // An empty first chat has nothing to delete.
    if (chat === main && !chat.harness) continue;
    if (isClown(chat)) clowns?.remove(chat.clown);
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
  const name = `<strong>${esc(project.name)}</strong>`,chats = chatsIn(project),busy = activeIn(project).length;
  const what = `Delete ${busy ? 'it' : name}${chats.length ? ' with '+chatCount(chats.length) : ''}`;
  // A clown is more than a chat, so its project always asks, also after "Don't ask again".
  ask({item:project,key:busy || clownsOf(project,{one:'',many:''}) ? undefined : 'deleteProject',label:'Delete project',yes:'Delete',
    run:unlessNewWork(project,askToDeleteProject,() => deleteProject(project)),
    text:`${busy ? workIn(project,busy)+' ' : ''}${what}? ${[clownsOf(project,{one:'is deleted too',many:'are deleted too'}),'Its files on the disk stay.'].filter(Boolean).join(' ')}${chats.length ? ' You can restore the chats in Settings → History.' : ''}${chats.some(chat => routinesOf(chat).length) ? ' The routines of its clowns go too.' : ''}`});
}
