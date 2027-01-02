// Archive in the menu of a chat closes it: its agent stops, and the chat goes to the archive of its project.
// From there the user opens it again or deletes it. × on the row of a chat that rests does the same in one press.

// The chats whose agents stop right now, each with the end of its stop.
const stopping = new Map();
// What goes for good as soon as its agents have stopped. Until then no archive shows it.
const leaving = new Set();
const archiveRow = parent => ({id:'past:'+parent.id,type:'history',name:'Archive',parent});
const isArchived = chat => chat.harness && chat.parked && !chat.gone && !isClosedChat(chat) && !leaving.has(chat) && standsAlone(chat);
const archived = parent => parent.children.flatMap(child => child.type === 'topic' ? [child,...chatsOf(child)].filter(isArchived) : isArchivedProject(child) && !leaving.has(child) ? child : []);

function stopAgent(item) {
  // The chat reports its last work while it stops.
  const chat = windows.get(item),stops = chat ? chat.demo.sleep() : shell.sleep(item);
  Object.assign(item,{awake:false,agent:{state:'idle',stopped:true}});
  const end = stops.then(() => {
    stopping.delete(item);
    patchAgents();
    return true;
  },() => {
    // An agent that still runs must be in sight.
    operation('Agent did not stop');
    stopping.delete(item);
    Object.assign(item,{awake:true,parked:false});
    reopenAround(item);
    render();
    return false;
  });
  stopping.set(item,end);
  return end;
}
// The row goes, and the row that takes its place gets the focus.
function withoutRow(item, change) {
  const rows = () => [...tree.querySelectorAll('.row')];
  const at = rows().findIndex(row => row.dataset.id === item.id);
  // The row went earlier, while its agent stopped. The user can be at another row by now.
  if (at < 0) {
    const held = tree.contains(root.activeElement) && root.activeElement.closest('button');
    const place = held && rowItem(held),kind = held && held.dataset.action;
    change();
    return place ? render(place,kind) : render();
  }
  change();
  render();
  const left = rows();
  left[Math.min(at,left.length-1)]?.querySelector('.primary').focus({preventScroll:true});
}
// The nearest chat in the tree follows the row that closes with all that is in it.
function neighbor(item, closing) {
  const stays = chat => !chat.parked && !isFleeting(chat) && !isHidden(chat) && !closing.includes(chat);
  const rows = [...tree.querySelectorAll('.row:is(.topic,.group):not(.history)')].map(rowItem)
    .filter(place => place === item || place.type === 'topic' && stays(place));
  const at = rows.indexOf(item);
  return rows[at+1] ?? rows[at-1] ?? topics(state.root).find(stays);
}
function putAway(item, closing) {
  operation('Archive');
  const near = neighbor(item,closing);
  forgetMove();
  const next = closing.map(({id}) => workspace.drop(id)).findLast(id => id && !closing.includes(get(id)));
  const park = () => {
    for (const each of closing) Object.assign(each,{parked:true,unread:false});
  };
  if (closing.includes(state.selected)) {
    park();
    selectTopic(next ? get(next) : near ?? launcher(state.root));
  } else withoutRow(item,park);
}
// The helpers and forks of a chat stand inside it, so they close with it. Answers whether the agent of the chat stopped.
function archiveChat(item) {
  const helpers = workersOf(item),chats = [item,...helpers],selected = state.selected;
  const stops = chats.map(chat => chat.awake ? stopAgent(chat) : true);
  putAway(item,chats);
  if (helpers.length && !leaving.has(item)) offerUndo({chats,restore:() => undoArchive(chats,selected)},'Archived '+listOf([item.name,...crewCounts(helpers)]));
  // A helper that does not stop must be back in sight before its owner goes for good.
  return Promise.all(stops).then(([stopped]) => stopped);
}
// All helpers and forks under a chat, at any depth.
const workersOf = chat => helpersOf(chat).flatMap(helper => [helper,...workersOf(helper)]);
// The agents sleep until a message wakes them.
function undoArchive(chats, selected) {
  operation('Undo archive');
  for (const chat of chats) chat.parked = false;
  if (chats.includes(selected)) return selectTopic(selected);
  render(chats[0]);
}
const busyWith = item => item.agent?.login ? 'waits for a login' : ({working:'is still working',needs:'waits for your answer'}[item.agent?.state]);
// Only an agent that surely rests closes without a question. Answers what a chat still does.
function workOf(item) {
  // An agent without a process has stopped. Its last turn can still say that it works, after a restart of the window.
  if (item.parked || !item.awake) return '';
  const busy = busyWith(item) ?? (asksInReply(item) ? 'waits for your answer' : backgroundWords(item));
  if (busy) return busy;
  // After a start of the window an agent can work before its chat hears of it.
  return shell.isReal(item) && !openedChats.has(item.id) ? 'is not connected yet and can have work in progress' : '';
}
// Nothing goes on in the chat and in its helpers. A question to the user stays open also while its agent sleeps.
const rests = item => !isLauncher(item) && !item.launching && !item.forking && [item,...workersOf(item)].every(chat =>
  !chat.forking && !workOf(chat) && agentState(chat) !== 'needs' && !stopping.has(chat) && !activities.has(chat.id));
const activeIn = item => (item.type === 'group' ? topics(item) : [item,...workersOf(item)]).filter(workOf);
// An agent can start to work while the question is open. Then the question comes again and names it.
function unlessNewWork(item, askAgain, run) {
  const named = activeIn(item);
  return () => activeIn(item).every(chat => named.includes(chat)) ? run() : askAgain(item);
}
function workText(item) {
  const own = workOf(item),helpers = workersOf(item).filter(workOf),name = `<strong>${esc(item.name)}</strong>`;
  const theirs = helpers.length && `${listOf(crewCounts(helpers))} ${own ? '' : `of ${name} `}${helpers.length === 1 ? 'has' : 'have'} work in progress${own ? ' too' : ''}.`;
  return [own && `${name} ${own}.`,theirs].filter(Boolean).join(' ');
}
// An idle chat goes at once, because it comes back from the archive as it was.
function closeChat(item) {
  if (item.view) return closeTab(item);
  const text = workText(item);
  if (!text) return archiveChat(item);
  ask({item,label:'Archive chat',text,yes:'Stop and archive',run:unlessNewWork(item,closeChat,() => archiveChat(item))});
}
// ×. Without the archive it deletes, and the settings tell if it asks.
const dismissChat = item => keepsClosed() && !isDraft(item) ? closeChat(item) : askToDelete(item);
// The agent of a chat outside the archive stops first. If it does not stop, the chat comes back instead.
async function deleteChat(item) {
  if (!item.parked && !await leave(item,archiveChat)) return;
  // The user opened it again while its agent stopped, or an agent closed it for good.
  if (!item.parked || !get(item.id)) return;
  let kept;
  withoutRow(item,() => {
    forgetMove();
    kept = removeChat(item);
  });
  await kept;
}
// Out of sight, until its agents have stopped.
async function leave(item, close) {
  leaving.add(item);
  try {
    return await close(item);
  } finally {
    leaving.delete(item);
  }
}
// The chat leaves the window with the helpers under it. Those that stay move to the project. A helper that works on
// stays, and the archived ones go with their owner. byAgent: an agent closed it, so the host knows it and all helpers stay.
// Resolves when the host knows the chats as deleted.
function removeChat(item, byAgent = false) {
  operation('Delete');
  const staying = byAgent ? [...item.children] : descendants(item).filter(helper => !helper.parked && (helper.parent === item || helper.parent.parked));
  for (const helper of staying) {
    helper.parent.children.splice(helper.parent.children.indexOf(helper),1);
    attach(projectOf(item),helper);
  }
  const chats = [...descendants(item),item],kept = byAgent ? undefined : keepDeleted(chats);
  for (const chat of chats) {
    if (isClown(chat)) clowns?.remove(chat.clown);
    windows.delete(chat);
    shell.remove(chat);
    forgetOpening(chat);
  }
  removed(item);
  // The first chat holds the sidebar of the window, so it only goes out of sight until the next start.
  if (item.main) Object.assign(item,{children:[],gone:true});
  else item.parent.children.splice(item.parent.children.indexOf(item),1);
  return kept;
}
// An agent closed these helpers for good, and their agents ended already. The focus stays where the user put it.
function takeAway(chats) {
  operation('Close helpers');
  const seen = chats.includes(state.selected) && state.selected;
  const stays = chat => chat.type === 'topic' && !chat.parked && !chat.gone && !chats.includes(chat);
  // Who reads a closed helper goes on with the next tab, or with the chat that asked for the helper.
  const near = seen && (ancestors(seen).findLast(stays) ?? neighbor(seen,chats));
  if (chats.includes(confirming?.item)) closeConfirm();
  // A drag and an Undo must not bring a closed chat back, or look for their place beside it.
  finishDrag(false);
  const {item,before,chats:restored = []} = state.undo ?? {};
  if ([item,before,...restored].some(chat => chats.includes(chat))) forgetMove();
  const next = chats.map(({id}) => workspace.drop(id)).findLast(id => id && stays(get(id)));
  for (const chat of chats) Object.assign(chat,{parked:true,awake:false,unread:false});
  if (seen) selectTopic(next ? get(next) : near ?? launcher(state.root),true);
  // The lowest ones first, so that only helpers that stay are left under a chat.
  for (const chat of descendants(state.root).filter(chat => chats.includes(chat)).reverse()) removeChat(chat,true);
  render();
}
function askToDelete(item) {
  if (item.view) return closeTab(item);
  if (isDraft(item)) return askToDeleteDraft(item);
  if (isClown(item)) return askToDeleteClown(item);
  const work = workText(item),what = workOf(item) ? 'it' : `<strong>${esc(item.name)}</strong>`;
  // A fork is a chat of the user, so the question names it. One that came back from the archive alone stays.
  const along = workersOf(item),forks = descendants(item).filter(chat => isFork(chat) && (chat.parked || along.includes(chat))).length;
  const endsTerminals = windows.get(item)?.demo?.terminals().some(({isOwn,isRunning}) => isOwn && isRunning);
  ask({item,key:work ? undefined : 'delete',label:'Delete chat',yes:'Delete',run:unlessNewWork(item,askToDelete,() => deleteChat(item)),
    text:(work && work+' ') + `Delete ${what}${forks ? ' with '+forkCount(forks) : ''}? You can restore ${forks ? 'them' : 'it'} in Settings → History.${endsTerminals ? ' Your terminals in it end.' : ''}`});
}
