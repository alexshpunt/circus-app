// Close Project takes a project out of the sidebar. Its chats go to Settings → History, as deleted ones do. Its row stays in the
// list, so Circus Core keeps its instructions, memory and tasks, and the project comes back from New project or Settings → Projects.
// Only Settings → Projects deletes it.
// An older window knows only the archive, so a closed project is in there too. If that window brings it back, it is open.
const isClosedProject = place => place.type === 'group' && place.parked && !!place.closed;
const projectsFrom = project => [project,...descendants(project).filter(({type}) => type === 'group')];

// Out of sight, with everything in it. Answers whether all agents stopped.
async function putProjectAway(project) {
  const inside = descendants(project).filter(item => !item.parked);
  topics(project).filter(chat => chat.awake).forEach(stopAgent);
  const stops = stopsIn(project);
  for (const item of inside) item.closedWith = project.id;
  putAway(project,[project,...inside]);
  return (await Promise.all(stops)).every(Boolean);
}
// Its agents stop first, and one that does not stop brings it back. Answers whether the project is closed.
async function closeProject(project) {
  if (isClosedProject(project)) return true;
  const isEmpty = !chatsIn(project).length;
  if (!project.parked) {
    if (!await leave(project,putProjectAway)) return false;
  } else if (!(await Promise.all(stopsIn(project))).every(Boolean)) return false;
  // The user took it back while its agents stopped, or it went already.
  if (!project.parked || !get(project.id)) return false;
  withoutRow(project,() => {
    forgetMove();
    markClosed(project);
  });
  if (isEmpty) offerUndo({chats:[project],restore:() => openProject(project)},`Closed ${project.name}`);
  return true;
}
function markClosed(project) {
  operation('Close project');
  removeChatsIn(project);
  for (const place of projectsFrom(project)) Object.assign(place,{parked:true,closed:true});
}
const workIn = (project, busy) => `${chatCount(busy)} of <strong>${esc(project.name)}</strong> ${busy === 1 ? 'has' : 'have'} work in progress.`;
function askToCloseProject(project) {
  const chats = chatsIn(project).length,busy = activeIn(project).length;
  if (!chats) return closeProject(project);
  ask({item:project,key:busy ? undefined : 'closeProject',label:'Close project',yes:busy ? 'Stop and close' : 'Close',
    run:unlessNewWork(project,askToCloseProject,() => closeProject(project)),
    text:`${busy ? workIn(project,busy)+' ' : ''}Close ${busy ? 'it' : `<strong>${esc(project.name)}</strong>`} with ${chatCount(chats)}? The project stays in Settings → Projects, and ${chats === 1 ? 'its chat' : 'the chats'} in Settings → History.`});
}
// With the projects that closed together with it, and with those around it.
function openProject(project) {
  forgetMove();
  operation('Open project');
  reopenAround(project);
  reopen(project);
  if (isHidden(project)) bringOut(project);
  for (const place of ancestors(project)) place.expanded = true;
  render(project);
}

/** The projects stay, and their chats leave the window. */
function removeChatsIn(project) {
  // A clown that an earlier version left in it does not go with it.
  topics(project).filter(isClown).forEach(takeOutOfProject);
  const chats = descendants(project).filter(item => item.type === 'topic'),main = chats.find(chat => chat.main);
  // An empty first chat has nothing to delete.
  const gone = chats.filter(chat => chat !== main || chat.harness);
  keepDeleted(gone);
  for (const chat of gone) {
    windows.delete(chat);
    shell.remove(chat);
    forgetOpening(chat);
  }
  removed(...gone);
  for (const place of projectsFrom(project)) place.children = place.children.filter(({type}) => type === 'group');
  if (main) keepMain(main);
}
// The first chat holds the sidebar of the window, so it stays in the tree, out of sight if it was used.
function keepMain(main) {
  delete main.closedWith;
  main.children = [];
  main.parked = main.gone = !!main.harness;
  attach(state.root,main);
}
function removeProject(project) {
  operation('Delete project');
  removeChatsIn(project);
  unbindClowns(project);
  removed(project);
  project.parent.children.splice(project.parent.children.indexOf(project),1);
}

/** The closed project of this folder on this machine. Only one project has a folder, so it comes back in place of a copy. */
function closedProjectAt(path, machine) {
  const plain = folder => folder.replace(/(?<=.)[\\/]+$/,'');
  return path && descendants(state.root).find(place => isClosedProject(place) && place.path && plain(place.path) === plain(path) && machineOf(place) === machine);
}

// Circus Core keeps what belongs to a project on this computer.
const coreIdsOf = project => projectsFrom(project).map(({id}) => coreIdOf(id));
const askOwnHost = (path, project) => tellHost(undefined,'POST',path,{projects:coreIdsOf(project)});
/** For Settings → Projects. */
const keptProjects = {
  /** In the order of the sidebar: [{id, name, icon, folder, machine, place, depth, chats, busy, isOpen}]. icon: HTML.
   *  place: its row in Circus Core. A sample project has none, so its name stands for it. */
  all:() => descendants(state.root).filter(({type}) => type === 'group').map(project => ({
    id:project.id,name:project.name,icon:projectIcon(projectAppearance(project)),folder:project.path,machine:machineOf(project),
    place:shell.agents ? coreIdOf(project.id) : project.name,depth:ancestors(project).length - 1,
    chats:chatsIn(project).length,busy:activeIn(project).length,isOpen:!project.parked && !ancestors(project).some(place => place.parked)
  })),
  open:id => openProject(get(id)),
  /** What goes with the project: {tasks, records, instructions}, or nothing if the host does not tell it. */
  async contents(id) {
    if (!shell.agents) return {tasks:0,records:0,instructions:0};
    return askOwnHost('/projects/contents',get(id)).catch(error => {
      if (!isOldHost(error)) throw error;
    });
  },
  /** Deletes the project for good. Answers false if an agent did not stop, and then the project is open again. */
  async remove(id) {
    const project = get(id);
    if (!project) return true;
    if (!canClose(project)) throw new Error('A chat in it starts right now.');
    if (!await closeProject(project)) return false;
    // If this fails, the project stays closed, and the user can try again.
    if (shell.agents) await askOwnHost('/projects/delete',project).catch(error => {
      if (!isOldHost(error)) throw error;
    });
    forgetMove();
    removeProject(project);
    render();
    return true;
  }
};
