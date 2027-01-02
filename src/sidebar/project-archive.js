// A project from before Close Project can still be in the archive of its place, with the chats that went there with it. A press
// brings it back as it was, and its trash closes it, see closed-projects.js.
const isArchivedProject = place => place.type === 'group' && place.parked && !place.closed;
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
// The agents sleep until a message wakes them.
function reopen(project) {
  operation('Restore');
  project.parked = false;
  delete project.closed;
  for (const item of descendants(project)) {
    if (item.closedWith !== project.id) continue;
    item.parked = false;
    delete item.closed;
    delete item.closedWith;
  }
}
function reopenAround(item) {
  for (const place of ancestors(item)) if (place.type === 'group' && place.parked) reopen(place);
}
function restoreProject(project) {
  forgetMove();
  reopen(project);
  render(project);
}
