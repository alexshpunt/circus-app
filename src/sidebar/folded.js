// A folded chat with helpers is one card. A line of icons stands under its name, or its helpers lie under it as a stack.
// Both show only the next level. The state that a helper has here is the most urgent one of itself and of all below it.
const EDGES = 2,ICON = 22,GAP = 2,REST = 28;

// The state of a helper with all below it, and the chat that has this state: a call names the one that calls.
function signOf(helper) {
  const chats = [helper,...workersOf(helper)],mark = mostUrgent(chats.map(agentState));
  return {helper,mark,source:chats.find(chat => agentState(chat) === mark),isOpen:chats.includes(state.selected)};
}
const signsOf = chat => helpersOf(chat).map(signOf);
// An icon must not go away under the pointer when the user opens its chat, so the open one comes right after the calls.
const ORDER = ['needs','failed','open','done','frozen','working'];
function urgency({mark,isOpen}) {
  const at = ORDER.indexOf(isOpen && !['needs','failed'].includes(mark) ? 'open' : mark);
  return at < 0 ? ORDER.length : at;
}
const mostUrgentOf = (signs, count) => signs.toSorted((a,b) => urgency(a) - urgency(b)).slice(0,count);
const signClasses = ({helper,mark,source}) => [stateMark(source.id,mark).classes,!mark && !helper.awake && 'asleep'].filter(Boolean).join(' ');
const signFact = ({helper,source}) => source === helper ? aboutOf(helper) : `${source.name}: ${aboutOf(source)}`;

const callText = (mark, count) => mark === 'failed' ? count+' failed' : `${count} need${count === 1 ? 's' : ''} you`;
// A color never stands alone, so a call has words too. It counts the calls of any depth.
function callWord(chat) {
  const marks = workersOf(chat).map(agentState),mark = ['needs','failed'].find(name => marks.includes(name));
  return mark ? `<span class="word calls s-${mark}">${callText(mark,marks.filter(name => name === mark).length)}</span>` : '';
}

function helperIcon(sign) {
  const {helper,source,isOpen} = sign,title = esc(openTitle(helper,signFact(sign)));
  return `<button class="dot ${signClasses(sign)}${isOpen ? ' on' : ''}" data-id="${helper.id}" data-moves="${source.id}" data-action="open" title="${title}" aria-label="${title}">${light}${chatIcon(helper)}</button>`;
}
// The icons that fit keep the order of the helpers, so that they stay in their places while the states change.
function helperIcons(chat, width) {
  const signs = signsOf(chat),places = room => Math.max(1,Math.floor((room + GAP) / (ICON + GAP)));
  const shown = signs.length <= places(width) ? signs : mostUrgentOf(signs,places(width - REST));
  const rest = signs.length - shown.length,title = esc(foldTitle(chat,signs.length));
  return signs.filter(sign => shown.includes(sign)).map(helperIcon).join('')
    + (rest ? `<button class="rest" data-action="fold" title="${title}" aria-label="${title}">+${rest}</button>` : '');
}
// The edges are for the pointer. The chevron does the same with the keyboard.
function helperEdges(chat) {
  const signs = signsOf(chat),title = foldTitle(chat,signs.length);
  return mostUrgentOf(signs,EDGES).map((sign,at) => {
    const fact = signFact(sign),name = sign.source === sign.helper ? sign.helper.name+(fact ? ': '+fact : '') : fact;
    return `<button class="edge ${signClasses(sign)}" style="--depth:${at + 1}" data-moves="${sign.source.id}" data-action="fold" tabindex="-1" aria-hidden="true" title="${esc(title+' · '+name)}">${light}</button>`;
  }).reverse().join('');
}

const foldTitle = (chat, count) => `${chat.expanded ? 'Hide' : 'Show'} ${helperCount(count)} of ${chat.name}`;
function foldButton(chat, helpers) {
  const title = esc(foldTitle(chat,helpers.length));
  const count = !chat.expanded && helperLook() === 'stack' ? `<span class="count">${helpers.length}</span>` : '';
  return `${count}<button class="fold" data-action="fold" aria-expanded="${chat.expanded}" title="${title}" aria-label="${title}">${chevron()}</button>`;
}
// The row of a stack has the call of its helpers, because there is no other line for it. A call of the chat itself goes first.
function rowState(item) {
  const own = topicState(item);
  const isStack = helperLook() === 'stack' && !item.expanded && !['needs','failed'].includes(agentState(item));
  return {...own,word:isStack && callWord(item) || own.word};
}
function foldedEntry(chat, helpers) {
  const row = topicRow(chat,{fold:foldButton(chat,helpers)});
  if (helperLook() === 'stack') {
    return `<div class="entry folded stacked" style="--edges:${Math.min(EDGES,helpers.length)}">${row}<div class="edges" data-id="${chat.id}"></div></div>`;
  }
  return `<div class="entry folded lined">${row}<div class="crew" data-id="${chat.id}"><div class="dots"></div></div></div>`;
}

// What each box shows. The light that is on is no change.
const drawn = new WeakMap();
// Answers whether the box changed. The focus stays on its button.
function redraw(box, html) {
  const next = html.replaceAll(' steady','');
  if (drawn.get(box) === next) return false;
  drawn.set(box,next);
  const focused = box.contains(root.activeElement) && root.activeElement;
  box.innerHTML = html;
  if (!focused) return true;
  const same = focused.dataset.id ? `.dot[data-id="${focused.dataset.id}"]` : '.rest';
  (box.querySelector(same) ?? box.closest('.entry').querySelector('.primary')).focus();
  return true;
}
// The words come first, because the icons get the room that is left. All widths are read at once.
function patchFolded() {
  for (const box of tree.querySelectorAll('.edges')) redraw(box,helperEdges(get(box.dataset.id)));
  const lines = [...tree.querySelectorAll('.crew')].map(box => ({chat:get(box.dataset.id),box,dots:box.firstElementChild}));
  for (const {chat,box} of lines) {
    const old = box.querySelector('.calls'),word = callWord(chat);
    if ((old?.outerHTML ?? '') === word) continue;
    old?.remove();
    box.insertAdjacentHTML('beforeend',word);
  }
  const widths = lines.map(({dots}) => dots.clientWidth);
  return lines.filter(({chat,dots},at) => redraw(dots,helperIcons(chat,widths[at]))).length > 0;
}
