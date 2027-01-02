// A folded chat with helpers is one card. A line of icons stands under its name, or its helpers lie under it as a stack.
// A folded project has the same line with its active chats and the projects in it that have some. All of them show only the next level.
// The state that an icon has here is the most urgent one of its chat or project and of all below it.
const EDGES = 2,ICON = 22,GAP = 2,REST = 28;

// What the line of a folded chat or project shows, and all chats below it. A chat of a project counts only while it is
// active: a project keeps many chats that rest, and they have nothing to tell.
const crewOf = place => place.type === 'topic' ? helpersOf(place)
  : visibleChildren(place).filter(child => child.type === 'topic' ? child.harness && !child.gone && isActive(child) : chatsBelow(child).length);
// It works, calls the user, failed or has news. Its helpers count too. Work in the background counts until the agent says
// that its task is done: before that the agent waits for it, and after that it is only left there, such as a server.
const isActive = chat => chatsAt(chat).some(each => agentState(each) || !chat.done && runningIn(each).length > 0);
const chatsBelow = place => crewOf(place).flatMap(chatsAt);
const chatsAt = item => item.type === 'topic' ? [item,...workersOf(item)] : chatsBelow(item);
// Hidden and the archive are out of the way, so a project there stays one low row.
const showsCrew = project => projectLook() === 'line' && !project.expanded && !project.parked && !isHidden(project) && crewOf(project).length > 0;

// The state of a chat or a project with all below it, and the chat that has this state: a call names the one that calls.
function signOf(item) {
  const chats = chatsAt(item),mark = mostUrgent(chats.map(agentState));
  return {item,mark,source:chats.find(chat => agentState(chat) === mark),isOpen:[item,...descendants(item)].includes(state.selected),isAsleep:!mark && !chats.some(chat => chat.awake)};
}
const signsOf = place => [...crewOf(place).map(signOf),...place.type === 'topic' ? terminalsOf(place).map(terminalSign) : []];
// An icon must not go away under the pointer when the user opens its chat, so the open one comes right after the calls.
const ORDER = ['needs','failed','open','done','frozen','working','waiting','','asleep'];
const urgency = ({mark,isOpen,isAsleep}) => ORDER.indexOf(isOpen && !['needs','failed'].includes(mark) ? 'open' : isAsleep ? 'asleep' : mark);
const mostUrgentOf = (signs, count) => signs.toSorted((a,b) => urgency(a) - urgency(b)).slice(0,count);
const signClasses = ({mark,source,isAsleep}) => [stateMark(source.id,mark).classes,isAsleep && 'asleep'].filter(Boolean).join(' ');
// A project with work only in the background has no fact of its own.
function signFact({item,source,mark}) {
  if (item.terminal) return '';
  if (source === item) return aboutOf(item);
  return mark ? `${source.name}: ${aboutOf(source)}` : '';
}
const signTitle = sign => sign.item.terminal ? terminalTitle(sign.item) : sign.item.type === 'topic' ? openTitle(sign.item,signFact(sign))
  : ['Show '+sign.item.name,signFact(sign)].filter(Boolean).join(' · ');

const callText = (mark, count) => mark === 'failed' ? count+' failed' : `${count} need${count === 1 ? 's' : ''} you`;
// A color never stands alone, so a call has words too. It counts the calls of any depth.
function callWord(place) {
  const marks = chatsBelow(place).map(agentState),mark = ['needs','failed'].find(name => marks.includes(name));
  return mark ? `<span class="word calls s-${mark}">${callText(mark,marks.filter(name => name === mark).length)}</span>` : '';
}

function crewIcon(sign) {
  const {item,source,isOpen} = sign,title = esc(signTitle(sign));
  return `<button class="dot ${signClasses(sign)}${isOpen ? ' on' : ''}" data-id="${item.id}" data-moves="${source.id}" data-action="open-icon" title="${title}" aria-label="${title}">${light}${markerOf(item)}</button>`;
}
// The icons that fit keep the order of the rows, so that they stay in their places while the states change.
function crewIcons(place, width) {
  const signs = signsOf(place),places = room => Math.max(1,Math.floor((room + GAP) / (ICON + GAP)));
  const shown = signs.length <= places(width) ? signs : mostUrgentOf(signs,places(width - REST));
  const rest = signs.length - shown.length,title = esc(place.type === 'topic' ? foldTitle(place) : 'Show all in '+place.name);
  return signs.filter(sign => shown.includes(sign)).map(crewIcon).join('')
    + (rest ? `<button class="rest" data-action="fold" title="${title}" aria-label="${title}">+${rest}</button>` : '');
}
// The edges are for the pointer. The chevron does the same with the keyboard.
function helperEdges(chat) {
  const signs = signsOf(chat),title = foldTitle(chat);
  return mostUrgentOf(signs,EDGES).map((sign,at) => {
    const fact = signFact(sign),name = sign.source === sign.item ? sign.item.name+(fact ? ': '+fact : '') : fact;
    return `<button class="edge ${signClasses(sign)}" style="--depth:${at + 1}" data-moves="${sign.source.id}" data-action="fold" tabindex="-1" aria-hidden="true" title="${esc(title+' · '+name)}">${light}</button>`;
  }).reverse().join('');
}

function foldTitle(chat) {
  const helpers = helpersOf(chat).length,terminals = terminalsOf(chat).length;
  return `${chat.expanded ? 'Hide' : 'Show'} ${[helpers && helperCount(helpers),terminals && terminalCount(terminals)].filter(Boolean).join(' and ')} of ${chat.name}`;
}
function foldButton(chat) {
  const title = esc(foldTitle(chat));
  const count = !chat.expanded && helperLook() === 'stack' ? `<span class="count">${crewSize(chat)}</span>` : '';
  return `${count}<button class="fold" data-action="fold" aria-expanded="${chat.expanded}" title="${title}" aria-label="${title}">${chevron()}</button>`;
}
// The row of a stack has the call of its helpers, because there is no other line for it. A call of the chat itself goes first.
function rowState(item) {
  const own = topicState(item);
  const isStack = helperLook() === 'stack' && !item.expanded && !['needs','failed'].includes(agentState(item));
  return {...own,word:isStack && callWord(item) || own.word};
}
function foldedEntry(chat) {
  const row = topicRow(chat,{fold:foldButton(chat)});
  if (helperLook() === 'stack') {
    return `<div class="entry folded stacked" style="--edges:${Math.min(EDGES,crewSize(chat))}">${row}<div class="edges" data-id="${chat.id}"></div></div>`;
  }
  return `<div class="entry folded lined">${row}${crewLine(chat)}</div>`;
}
const crewLine = place => `<div class="crew" data-id="${place.id}"><div class="dots"></div></div>`;
// A press on an icon opens its chat, and the project stays folded. A project has no
// view of its own, so its icon unfolds the way to it.
function openIcon(item) {
  if (item.type === 'topic') return requestTopic(item,true);
  for (const place of [item,...ancestors(item)]) place.expanded = true;
  render(item);
  reveal(nav.querySelector(`.row[data-id="${item.id}"]`).parentElement);
}
/** The icon for a chat or a project in the line of a folded project: its own, or that of the row above it. */
const iconIn = (project, item) => [item,...ancestors(item).reverse()]
  .map(({id}) => tree.querySelector(`.crew[data-id="${project.id}"] .dot[data-id="${id}"]`)).find(Boolean);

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
// The line of a project comes with its first active chat and goes with the last one.
function patchLines() {
  for (const row of tree.querySelectorAll('.row.group:not(.history)')) {
    const project = rowItem(row),entry = row.parentElement,line = entry.querySelector(':scope > .crew'),isLined = showsCrew(project);
    if (isLined === !!line) continue;
    entry.classList.toggle('lined',isLined);
    if (isLined) {
      row.insertAdjacentHTML('afterend',crewLine(project));
      continue;
    }
    const hadFocus = line.contains(root.activeElement);
    line.remove();
    if (hadFocus) row.querySelector('.primary').focus();
  }
}
// The words come first, because the icons get the room that is left. All widths are read at once.
function patchFolded() {
  patchLines();
  for (const box of tree.querySelectorAll('.edges')) redraw(box,helperEdges(get(box.dataset.id)));
  const lines = [...tree.querySelectorAll('.crew')].map(box => ({place:rowItem(box),box,dots:box.firstElementChild}));
  for (const {place,box} of lines) {
    const old = box.querySelector('.calls'),word = callWord(place);
    if ((old?.outerHTML ?? '') === word) continue;
    old?.remove();
    box.insertAdjacentHTML('beforeend',word);
  }
  const widths = lines.map(({dots}) => dots.clientWidth);
  return lines.filter(({place,dots},at) => redraw(dots,crewIcons(place,widths[at]))).length > 0;
}
