// One press closes a chat: its agent stops, and the chat goes to the archive of its project.
// From there the user opens it again or deletes it. Without the archive it goes for good at once.

// The chats whose agents stop right now, each with the end of its stop.
const stopping = new Map();
// What goes for good as soon as its agents have stopped. Until then no archive shows it.
const leaving = new Set();
const archiveRow = parent => ({id:'past:'+parent.id,type:'history',name:'Archive',parent});
const isArchived = chat => chat.harness && chat.parked && !chat.gone && !leaving.has(chat) && standsAlone(chat);
const archived = parent => parent.children.flatMap(child => child.type === 'topic' ? [child,...chatsOf(child)].filter(isArchived) : isClosed(child) && !leaving.has(child) ? child : []);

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
  const stays = chat => !chat.parked && !isLauncher(chat) && !isHidden(chat) && !closing.includes(chat);
  const rows = [...tree.querySelectorAll('.row:is(.topic,.group):not(.history)')].map(row => get(row.dataset.id))
    .filter(place => place === item || place.type === 'topic' && stays(place));
  const at = rows.indexOf(item);
  return rows[at+1] ?? rows[at-1] ?? topics(state.root).find(stays);
}
function putAway(item, closing) {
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
// The helpers of a chat work for it, so they close with it. Answers whether the agent of the chat stopped.
function archiveChat(item) {
  const helpers = workersOf(item),chats = [item,...helpers],selected = state.selected;
  const stops = chats.map(chat => chat.awake ? stopAgent(chat) : true);
  putAway(item,chats);
  if (helpers.length && !leaving.has(item)) offerUndo({chats,restore:() => undoArchive(chats,selected)},`Archived ${item.name} and ${helperCount(helpers.length)}`);
  // A helper that does not stop must be back in sight before its owner goes for good.
  return Promise.all(stops).then(([stopped]) => stopped);
}
// All helpers under a chat, also those of its helpers.
const workersOf = chat => helpersOf(chat).flatMap(helper => [helper,...workersOf(helper)]);
// The agents sleep until a message wakes them.
function undoArchive(chats, selected) {
  for (const chat of chats) chat.parked = false;
  if (chats.includes(selected)) return selectTopic(selected);
  render(chats[0]);
}
const busyWith = item => ({working:'is still working',needs:'waits for your answer'}[item.agent?.state]);
// Only work in progress asks first: everything else comes back from the archive as it was, or the user does without the archive.
function closeChat(item) {
  const busy = busyWith(item),helpers = workersOf(item).filter(busyWith).length;
  const run = () => keepsClosed() ? archiveChat(item) : deleteChat(item);
  if (!busy && !helpers) return run();
  const name = `<strong>${esc(item.name)}</strong>`,own = busy && `${name} ${busy}.`;
  const theirs = helpers && `${helperCount(helpers)} ${busy ? '' : `of ${name} `}${helpers === 1 ? 'has' : 'have'} work in progress${busy ? ' too' : ''}.`;
  ask({item,key:'archive',label:closeWord()+' chat',text:[own,theirs].filter(Boolean).join(' '),
    yes:'Stop and '+closeWord().toLowerCase(),run});
}
// The agent of a chat outside the archive stops first. If it does not stop, the chat comes back instead.
async function deleteChat(item) {
  if (!item.parked && !await leave(item,archiveChat)) return;
  // The user opened it again while its agent stopped, or an agent closed it for good.
  if (!item.parked || !get(item.id)) return;
  withoutRow(item,() => {
    forgetMove();
    removeChat(item);
  });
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
// stays, and the archived ones go with their owner.
function removeChat(item, stays = helper => !helper.parked) {
  for (const helper of item.children.filter(stays)) {
    item.children.splice(item.children.indexOf(helper),1);
    attach(projectOf(item),helper);
  }
  for (const chat of [...descendants(item),item]) {
    windows.delete(chat);
    shell.remove(chat);
    forgetOpening(chat);
  }
  // The first chat holds the sidebar of the window, so it only goes out of sight until the next start.
  if (item.main) Object.assign(item,{children:[],gone:true});
  else item.parent.children.splice(item.parent.children.indexOf(item),1);
}
// An agent closed these helpers for good, and their agents ended already. The focus stays where the user put it.
function takeAway(chats) {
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
  for (const chat of descendants(state.root).filter(chat => chats.includes(chat)).reverse()) removeChat(chat,() => true);
  render();
}
function askToDelete(item) {
  const name = `<strong>${esc(item.name)}</strong>`,busy = !item.parked && busyWith(item);
  const work = busy ? `${name} ${busy}. ` : '',endsTerminals = windows.get(item)?.demo?.terminals().some(({isOwn,isRunning}) => isOwn && isRunning);
  ask({item,key:'delete',label:'Delete chat',yes:'Delete',run:() => deleteChat(item),
    text:work + (shell.isReal(item) ? `Delete ${busy ? 'it' : name} from Circus? The agent keeps its own copy of the session.${endsTerminals ? ' Your terminals in it end.' : ''}` : `Delete ${busy ? 'it' : name} for good?`)});
}
