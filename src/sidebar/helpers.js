// An agent can start chats for its own work. Such a helper stands under the chat that asked for it, its owner.
const {readTitle} = require('real/agent-message');
/** The name of a chat from the host or from an earlier version, which kept the tag of the first message in it. */
const chatNameOf = title => title && (readTitle(title) ?? 'New helper');
const ownerOf = chat => chat.parent.type === 'topic' ? chat.parent : null;
/** The chat that this one is a copy of. A deleted one is no place to go to. */
const sourceOf = chat => chat.source && descendants(state.root).find(other => other.type === 'topic' && coreIdOf(other.id) === chat.source && !other.gone && !isClosedChat(other));
/** A fork stands inside its source like a helper, but it works for the user: its source neither waits for it nor hears from it. */
const isFork = chat => !!chat.source && !!ownerOf(chat) && chat.source === coreIdOf(ownerOf(chat).id);
const isHelper = chat => !!ownerOf(chat) && !isFork(chat);
/** Where the chat comes from, the outermost first: [{chat, isCopied, open()}]. isCopied: the next one is a copy of it. */
function originsOf(chat) {
  const origins = [];
  for (let item = chat; item;) {
    const owner = ownerOf(item),from = owner && !owner.gone ? owner : sourceOf(item);
    // An agent can claim the chat that it is a copy of.
    if (!from || from === chat || origins.some(origin => origin.chat === from)) break;
    origins.unshift({chat:from,icon:chatIcon(from),isCopied:from !== owner || isFork(item),open:() => openFound(from)});
    item = from;
  }
  return origins;
}
const rowProjectOf = chat => ancestors(chat).findLast(place => place.type !== 'topic');
/** The project in which a chat works. A clown stands apart from the projects and works in the one to which it is bound. */
const projectOf = chat => boundProjectOf(chat) ?? rowProjectOf(chat);
/** The project of a chat and those around it, the nearest one first. */
function projectsAround(chat) {
  const project = projectOf(chat);
  return [project,...ancestors(project).reverse()].filter(place => place.type === 'group');
}
// The chats of a project with their helpers, without the projects inside it.
const chatsOf = place => place.children.filter(child => child.type === 'topic').flatMap(chat => [chat,...chatsOf(chat)]);
// A helper leaves its owner while only one of them is in the archive.
function standsAlone(chat) {
  const owner = ownerOf(chat);
  return !owner || owner.gone || owner.parked !== chat.parked;
}
const helpersOf = chat => chat.children.filter(helper => helper.harness && !helper.gone && !standsAlone(helper));
const forkCount = count => count === 1 ? '1 fork' : count+' forks';
const listOf = parts => new Intl.ListFormat('en-GB').format(parts.filter(Boolean));
/** The parts of a list, such as "2 helpers" and "1 fork". */
function crewCounts(chats) {
  const forks = chats.filter(isFork).length,helpers = chats.length - forks;
  return [helpers && (helpers === 1 ? '1 helper' : helpers+' helpers'),forks && forkCount(forks)];
}

// What stands under a chat: its helpers and forks, and after them the terminals that the user started in it.
const crewSize = chat => helpersOf(chat).length + terminalsOf(chat).length;
function ownerEntry(chat) {
  if (!chat.expanded) return foldedEntry(chat);
  return `<div class="entry project owner" ${projectStyle(chat.appearance ?? {})}>${topicRow(chat,{fold:foldButton(chat)})}<div class="children">${[...helpersOf(chat).map(entry),...terminalsOf(chat).map(terminalEntry)].join('')}</div></div>`;
}

// Each chat on the screen names its owner.
function showOwners() {
  for (const frame of shell.frames()) if (shell.ready(frame.topic.id)) frame.contentWindow.demo.showOwner();
}

// The owners that the hosts told last, by machine and helper.
const toldOwners = new Map();
// The sessions that an agent, a routine or the user closed for good, by machine.
const toldClosed = new Map();
/** Those of this computer. In the prototype none, and nothing before the host told them. */
const closedHere = () => shell.agents ? toldClosed.get(undefined) : new Set();
// The host tells which helpers run and which ones an agent closed. The rows of the others stay as they are.
function showHelpers(helpers, machine, closed) {
  forgetClosed(machine);
  toldClosed.set(machine,new Set(closed.map(({session}) => session)));
  const place = chat => chat && `${chat.agent}\n${chat.session}`;
  const known = new Map(),gone = new Set(closed.map(place)),leaving = [];
  for (const chat of descendants(state.root)) {
    const session = chat.type === 'topic' && shell.sessionOf(chat);
    if (!session || session.machine !== machine) continue;
    if (chat.closed) {
      if (isClosedChat(chat)) continue;
      // Its agent runs again, so the host does not call it closed any more.
      if (!gone.has(place(session))) shareAgain(chat);
    } else if (gone.has(place(session)) && !chat.gone) {
      leaving.push(chat);
      continue;
    }
    known.set(place(session),chat);
  }
  if (leaving.length) takeAway(leaving);
  const isMoved = followOwners(helpers,machine,known,place);
  const fresh = [];
  // An owner can be a helper itself, and then it can come later in the list.
  for (let left = helpers.filter(helper => !known.has(place(helper))); left.length;) {
    const now = left.filter(helper => !left.some(other => place(other) === place(helper.owner)));
    // Two chats never own each other.
    if (!now.length) break;
    for (const helper of now) {
      const owner = known.get(place(helper.owner));
      // Its owner is a chat of another window.
      if (helper.owner && !owner) continue;
      const chat = attachHelper(owner,helper,machine);
      known.set(place(helper),chat);
      fresh.push(chat);
    }
    left = left.filter(helper => !now.includes(helper));
  }
  const talks = new Set(helpers.filter(helper => helper.with_user).map(place));
  for (const [key,chat] of known) chat.withUser = talks.has(key);
  showOwners();
  if (fresh.length || isMoved) render();
  showRuns();
  if (!fresh.length) return;
  // Each one connects to its agent, so that its row shows the state.
  openLater(fresh);
}
// An agent can claim a chat that runs already, and release one. Only such a change moves a row, so a helper that the
// user took out of its owner stays where the user put it. Answers whether a row moved.
function followOwners(helpers, machine, known, place) {
  const before = toldOwners.get(machine),told = new Map(before);
  toldOwners.set(machine,told);
  let isMoved = false;
  for (const helper of helpers) {
    const key = place(helper),chat = known.get(key),to = place(helper.owner) ?? null,from = before?.get(key) ?? null;
    told.set(key,to);
    if (!before || !chat || to === from) continue;
    const owner = known.get(to),parent = owner ?? (ownerOf(chat) && projectOf(chat));
    // The new owner is a chat of another window, or the row stands there already.
    if (to && !owner || !parent || parent === chat.parent || [chat,...descendants(chat)].includes(parent)) continue;
    chat.parent.children.splice(chat.parent.children.indexOf(chat),1);
    attachUnder(parent,chat);
    isMoved = true;
  }
  return isMoved;
}
// A row that the user reads must not grow by itself.
function attachUnder(owner, chat) {
  const expanded = owner.type !== 'topic' || owner.children.length ? owner.expanded : false;
  attach(owner,chat);
  owner.expanded = expanded;
}
function attachHelper(owner, {agent,session,folder,title:told}, machine) {
  const title = chatNameOf(told);
  // Without a machine the chat takes its default, this computer.
  const stored = {title,real:{session},state:{...(machine && {machine}),harness:agent,folder}};
  const chat = topic(title ?? 'New helper',folder,{harness:agent,stored});
  // An agent that runs must be in sight, so it does not go into a closed project, or into one of an older archive.
  attachUnder(owner && !ancestors(owner).some(({type,parked}) => type === 'group' && parked) ? owner : state.root,chat);
  return chat;
}
