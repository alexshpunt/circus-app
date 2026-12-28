// An agent can start chats for its own work. Such a helper stands under the chat that asked for it, its owner.
const ownerOf = chat => chat.parent.type === 'topic' ? chat.parent : null;
const projectOf = chat => ancestors(chat).findLast(place => place.type !== 'topic');
// The chats of a project with their helpers, without the projects inside it.
const chatsOf = place => place.children.filter(child => child.type === 'topic').flatMap(chat => [chat,...chatsOf(chat)]);
// A helper leaves its owner while only one of them is in the archive.
function standsAlone(chat) {
  const owner = ownerOf(chat);
  return !owner || owner.gone || owner.parked !== chat.parked;
}
const helpersOf = chat => chat.children.filter(helper => helper.harness && !helper.gone && !standsAlone(helper));
const helperCount = count => count === 1 ? '1 helper' : count+' helpers';

// The icons of a folded chat: the helpers that need the user come first.
const URGENCY = ['needs','failed','done','frozen','working'];
const ICONS = 2;
function urgency(chat) {
  const at = URGENCY.indexOf(agentState(chat));
  return at < 0 ? URGENCY.length : at;
}
function helperIcon(helper) {
  const {classes,title} = topicState(helper);
  return `<button class="dot ${classes}${helper === state.selected ? ' on' : ''}" data-id="${helper.id}" data-action="open" title="${esc(title)}" aria-label="${esc(title)}">${light}${chatIcon(helper)}</button>`;
}
// Answers with the icons and the room that they take from the row.
function foldedHelpers(chat, helpers) {
  // The word about the owner itself takes the place of one icon.
  const count = topicState(chat).word ? 1 : ICONS;
  const first = helpers.toSorted((a,b) => urgency(a)-urgency(b)).slice(0,count);
  const number = `<span class="number" title="${helperCount(helpers.length)}">${helpers.length}</span>`;
  return {room:first.length*30+34,
    icons:`<span class="dots" data-id="${chat.id}">${first.map(helperIcon).join('')}<span class="last">${number}${closeAction(chat)}</span></span>`};
}
function foldButton(chat, helpers) {
  const title = `${chat.expanded ? 'Hide' : 'Show'} ${helperCount(helpers.length)} of ${chat.name}`;
  return `<button class="fold" data-action="fold" aria-expanded="${chat.expanded}" title="${esc(title)}" aria-label="${esc(title)}">${chevron()}</button>`;
}
// The icons on the screen. The light that is on is no change.
const drawn = new Map();
const withoutLight = icons => icons.replaceAll(' steady','');
function ownerEntry(chat, helpers) {
  const fold = foldButton(chat,helpers);
  if (chat.expanded) return `<div class="entry project owner">${topicRow(chat,{fold})}<div class="children">${helpers.map(entry).join('')}</div></div>`;
  const {room,icons} = foldedHelpers(chat,helpers);
  drawn.set(chat.id,withoutLight(icons));
  return `<div class="entry folded">${topicRow(chat,{fold,room})}${icons}</div>`;
}
// The order of the icons follows the states, so they are drawn again. The focus stays on its button.
function patchFolded() {
  for (const old of tree.querySelectorAll('.dots')) {
    const chat = get(old.dataset.id),{room,icons} = foldedHelpers(chat,helpersOf(chat));
    old.parentElement.querySelector('.row').style.paddingRight = room+'px';
    if (drawn.get(chat.id) === withoutLight(icons)) continue;
    drawn.set(chat.id,withoutLight(icons));
    const focused = old.contains(root.activeElement) && root.activeElement.closest('[data-id]').dataset.id;
    old.insertAdjacentHTML('afterend',icons);
    const next = old.nextElementSibling;
    old.remove();
    if (focused) (next.querySelector(`.dot[data-id="${focused}"]`) ?? next.previousElementSibling.querySelector('.primary')).focus();
  }
}

// Each chat on the screen names its owner.
function showOwners() {
  for (const frame of shell.frames()) if (shell.ready(frame.topic.id)) frame.contentWindow.demo.showOwner();
}

// The owners that the hosts told last, by machine and helper.
const toldOwners = new Map();
// The host tells which helpers run and which ones an agent closed. The rows of the others stay as they are.
function showHelpers(helpers, machine, closed) {
  const place = chat => chat && `${chat.agent}\n${chat.session}`;
  const known = new Map(),gone = new Set(closed.map(place)),leaving = [];
  for (const chat of descendants(state.root)) {
    const session = chat.type === 'topic' && shell.sessionOf(chat);
    if (!session || session.machine !== machine) continue;
    if (gone.has(place(session)) && !chat.gone) leaving.push(chat);
    else known.set(place(session),chat);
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
function attachHelper(owner, {agent,session,folder,title}, machine) {
  // Without a machine the chat takes its default, this computer.
  const stored = {title,real:{session},state:{...(machine && {machine}),harness:agent,folder}};
  const chat = topic(title ?? 'New helper',folder,{harness:agent,stored});
  // An agent that runs must be in sight, so it does not go into a closed project.
  attachUnder(owner && !ancestors(owner).some(isClosed) ? owner : state.root,chat);
  return chat;
}
