// One window: the caption, the sidebar and the workspace. Every chat has a space of its own, or shares the
// space of its group. A click on a chat in the sidebar opens its whole space. The chats stay in frames that
// the page owns, so a frame never moves in the document: that would reload it.
const layout = require('workspace/layout');
const tabCommand = require('tabs/keys');
const least = {row:280,column:200};
let shell, chats, controls, root, area, body, drop, sashes;
let space, wanted;
let groups = [];
// The chats in the order of their use, the last one at the end.
const used = [];
const typeAhead = require('workspace/type-ahead')();
// going: {from, guest}, the tab that goes along to the chat that opens now. along: the same until this chat is there.
let going, along;
// The chat with an open page, such as the settings. It takes the place of all chats of the window.
let covered;
let update, textWidth, themes, phone;
const {paint:paintTheme} = require('themes/look');

function showTheme() {
  paintTheme(body,themes.current);
  paintTheme(shell.page.document.documentElement,themes.current);
  shell.page.runner?.paintAround?.(shell.page.getComputedStyle(body).getPropertyValue('--strip'));
  for (const frame of shell.frames()) {
    const chat = frame.contentWindow;
    if (!chat?.demo) continue;
    paintTheme(chat.document.documentElement,themes.current);
    chat.demo.paintSettings?.();
  }
  if (space) place();
}

function build() {
  typeAhead.listen(shell.page.document);
  root = shell.box.attachShadow({mode:'open'});
  // The styles of the kit and of the caption are in the document of the chat. Here the window is the root.
  const kit = [...document.querySelectorAll('style')].map(style => style.textContent).join('\n').replaceAll(':root',':host');
  const states = require('agents/row-styles').replaceAll('#tree','.chat-strip');
  root.innerHTML = `<style>${kit}</style><style>${require('workspace/styles')}${require('workspace/tile-styles')}${require('row-menu').css}${require('updates/button').css}${states}${require('phone/window-styles')}</style>
    <div class="shell" data-theme="paper">
      <div class="shell-body"><div class="panes">
        <slot></slot><div class="drop-preview" hidden></div><div class="drop-line" hidden></div>
      </div></div>
    </div>
    <div class="drag-ghost" hidden></div>`;
  body = root.querySelector('.shell');
  require('field-focus')(body);
  area = root.querySelector('.panes');
  const bar = document.getElementById('titlebar').cloneNode(true);
  for (const id of ['menuBtn','menubar','caption']) bar.querySelector('#'+id).remove();
  bar.classList.add('with-sidebar');
  body.prepend(bar);
  controls = window.demo.windowControls({bar,area:root,box:body,page:shell.page});
  shell.box.showSize = controls.showSize;
  // Only the prototype has the button.
  shell.box.openKit = () => bar.querySelector('#kitToggle').click();
  require('tooltip')({page:shell.page,home:body});
  update = require('updates/button')({
    caption:bar,root:body,updates:window.demo.updates,
    resized:() => {if (space) place()},
    focusChat:() => shell.current().demo.focusDraft()
  });
  root.addEventListener('pointerdown',event => closePopups(event.target.closest?.('.chat-tab.current')?.dataset.chat),true);
  shell.page.document.addEventListener('keydown',findKey,true);
  root.addEventListener('keydown',forwardKey);
  drop = require('workspace/drop')({area,root,page:shell.page,least,current:() => space,stripAt,idOf});
  sashes = require('workspace/sashes')({area,least,place});
  listenToTabs();
  themes = require('themes/store')(shell.page,showTheme);
  showTheme();
  textWidth = require('workspace/text-width')({page:shell.page,changed() {if (space) place()}});
}
// The bar over a chat belongs to its tabs, also next to them.
function stripAt(x, y) {
  const frame = area.getBoundingClientRect(),bar = parseFloat(shell.page.getComputedStyle(area).getPropertyValue('--bar-height'));
  const box = layout.boxes(space).panes.find(({x:left,y:top,w}) => {
    const from = {x:frame.left+left*frame.width,y:frame.top+top*frame.height};
    return x >= from.x && x < from.x+w*frame.width && y >= from.y && y < from.y+bar;
  });
  return box && {pane:box.pane,strip:strips.get(box.pane.id)};
}
// In a side panel, the same commands search one tab or the whole panel.
function findKey(event) {
  const id = require('shortcuts').command(event),all = id === 'findAll';
  if (!all && id !== 'find') return;
  const isIn = selector => event.composedPath().some(place => place.matches?.(selector));
  // The keys in a terminal belong to its program. Ctrl+Shift+F still searches, as in other terminals.
  if (!all && isIn('.term-screen')) return;
  event.preventDefault();
  event.stopPropagation();
  // A dialog is over everything, so nothing behind it opens.
  if (isIn('dialog')) return;
  const {demo} = shell.current(),{panelFind} = demo;
  if (!isHidden() && panelFind?.holds(event.target)) return all ? panelFind.openAll() : panelFind.openTab();
  // A page with a search of its own, such as the settings, lies over the chat.
  if (!all && !isHidden() && demo.pages.find()) return;
  if (all || isHidden() || demo.home()) chats.search('',isHidden() && !all);
  else demo.find?.open();
}
// The shortcuts of the chat also work while the sidebar or a tab has the focus.
function forwardKey(event) {
  if (event.target.closest?.('dialog')) return;
  if (isHidden() && event.key === 'Escape') return shell.current().demo.pages.back();
  const command = !isHidden() && tabCommand(event);
  if (command && !event.defaultPrevented) {
    event.preventDefault();
    event.stopPropagation();
    if (!(event.repeat && command.once)) tabs.run(command);
    return;
  }
  if (event.defaultPrevented || !(event.ctrlKey || event.altKey || event.metaKey || /^F\d+$/.test(event.key))) return;
  const chat = shell.current();
  if (chat.document.body.dispatchEvent(new chat.KeyboardEvent('keydown',event))) return;
  event.preventDefault();
  event.stopPropagation();
}
// A press in one place closes the menus in the others. A chat does not see it by itself.
function closePopups(except) {
  for (const frame of shell.frames()) {
    if (frame.hidden || frame.topic.id === except || !shell.ready(frame.topic.id)) continue;
    const target = frame.contentDocument.body;
    for (const type of ['pointerdown','mousedown']) {
      target.dispatchEvent(new frame.contentWindow.MouseEvent(type,{bubbles:true,button:-1}));
    }
  }
}

const groupOf = id => groups.find(group => layout.paneOf(group,id));
function show(id) {
  const next = groupOf(id) ?? (space && layout.paneOf(space,id) ? space : layout.single(id));
  next.active = layout.paneOf(next,id).active = id;
  if (used.includes(id)) used.splice(used.indexOf(id),1);
  used.push(id);
  wanted = next;
  along = going;
  for (const pane of layout.panes(next.root)) shell.open(pane.active);
  if (shell.ready(id)) commit();
  else typeAhead.start();
}
// The old space stays on the screen until the new chat can replace it.
let pressed = false;
// A chat that leaves the screen ends its recording and puts the caret back into its message. That is no choice of the user.
let isLeaving = false;
function leaveScreen(frame) {
  isLeaving = true;
  try {
    frame.contentWindow.demo?.leave();
  } finally {
    isLeaving = false;
  }
}
function commit() {
  space = wanted;
  wanted = null;
  if (covered && covered !== space.active) leaveScreen(shell.frame(covered));
  place();
  // The tab stays where it is while its chat stays on the screen, such as in a group.
  if (along && !shownChats().includes(along.from)) shell.frame(space.active).contentWindow.demo.heldTab?.[along.guest.home === space.active ? 'comeHome' : 'hold'](along.guest);
  along = undefined;
  shell.activate(space.active,pressed);
  resumePage();
  typeAhead.finish(shell.current().document);
}
/** A page that keeps the chat comes back with its chat. */
function resumePage() {
  if (covered !== space.active) shell.current().demo.pages.comeToFront();
}
// The page has only its rows in the sidebar, and the user works in the chat. All else is as with another page.
const keepsChat = () => !!covered && !!shell.frame(covered)?.contentWindow.demo?.pages.keepsChat();
const isHidden = () => !!covered && !keepsChat();
function loaded(id) {
  const frame = shell.frame(id),chat = frame.contentWindow,doc = chat.document;
  // A chat that loads again starts without its page.
  if (covered === id) {
    covered = undefined;
    chats.page();
  }
  typeAhead.listen(doc);
  doc.addEventListener('keydown',findKey,true);
  doc.body.classList.add('tabbed');
  doc.getElementById('titlebar').classList.add('with-sidebar');
  // A press or the focus in a chat makes its pane the active one. Neither may move the focus.
  const use = () => {
    if (isLeaving || !space || space.active === id || frame.hidden) return;
    pressed = true;
    chats.select(id,true);
    pressed = false;
  };
  doc.addEventListener('pointerdown',event => {
    if (!event.isTrusted) return;
    closePopups(id);
    use();
  },true);
  doc.addEventListener('focusin',use);
  phone?.join(chat);
  chat.demo.look.shown = open => tabOf(id)?.classList.toggle('open',open);
  chat.demo.look.page = open => {
    if (!open && covered !== id) return;
    const isNew = !open || covered !== id;
    covered = open ? id : undefined;
    chats.page(open && chat.demo.pages.rows());
    if (isNew) place();
  };
  chat.demo.look.isFront = () => space?.active === id;
  chat.demo.look.searchPage = () => chats.search('',true);
  chat.demo.themes = themes;
  paintTheme(doc.documentElement,themes.current);
  chat.demo.chooseTextWidth = textWidth.set;
  chat.demo.look.focus = () => tabOf(id)?.querySelector('[role=tab]').focus();
  new chat.ResizeObserver(() => fitStrip(id)).observe(doc.getElementById('paneTitle'));
  if (wanted?.active === id) commit();
  else if (space) place();
}
const share = value => value*100+'%';
function boxes() {
  const {panes,sashes:lines} = layout.boxes(space);
  // A phone shows one chat, also of a group.
  const front = covered ?? (phone && space.active),one = front && panes.find(({pane}) => pane.active === front);
  return one ? {panes:[{...one,x:0,y:0,w:1,h:1}],lines:[]} : {panes,lines};
}
function place() {
  const {panes,lines} = boxes();
  const room = controls.room + update.room(body.classList.contains('narrow'));
  letGo();
  const seen = new Set(),grouped = !phone && layout.chats(space).length > 1;
  body.classList.toggle('grouped',grouped);
  for (const {pane,x,y,w,h} of panes) {
    const frame = shell.frame(pane.active);
    if (!frame || !shell.ready(pane.active)) continue;
    seen.add(frame);
    // One pixel is the line to the neighbor.
    const left = x > 0 ? 1 : 0,top = y > 0 ? 1 : 0;
    Object.assign(frame.style,{inset:'auto',left:`calc(${share(x)} + ${left}px)`,top:`calc(${share(y)} + ${top}px)`,
      width:`calc(${share(w)} - ${left}px)`,height:`calc(${share(h)} - ${top}px)`});
    const {classList} = frame.contentDocument.body,first = y === 0;
    frame.contentDocument.documentElement.style.setProperty('--caption-room',room+'px');
    frame.contentWindow.demo.setTextWidth(textWidth.value);
    // An open page takes the place of all groups.
    classList.toggle('grouped',grouped && pane.active !== covered);
    classList.toggle('room-left',first && x === 0 && chats.sidebarHidden());
    classList.toggle('room-right',first && x+w > .999);
    classList.toggle('sections-outside',pane.active === covered && (!!phone || chats.sidebarDocked()));
  }
  for (const frame of shell.frames()) {
    const hidden = !seen.has(frame);
    if (hidden && !frame.hidden) leaveScreen(frame);
    frame.hidden = hidden;
    if (!hidden) frame.contentWindow.demo?.comeToFront();
  }
  paintStrips(panes);
  sashes.paint(lines);
  chats.changed();
  shell.remember();
}

// A tab that came along ends with the visit to its chat. A page over the chats is no end of it.
function letGo() {
  const shown = shownChats();
  for (const frame of shell.frames()) if (!shown.includes(frame.topic.id) && shell.ready(frame.topic.id)) frame.contentWindow.demo.heldTab?.release();
}
/** open() leads to another chat, and the tab goes along, see panels/held.js. */
function takePanel(guest, open) {
  const from = space.active;
  going = {from,guest:{...guest,home:guest.home ?? from}};
  try {
    open();
  } finally {
    going = undefined;
  }
}

function leave(id) {
  const from = groupOf(id) ?? (space && layout.paneOf(space,id) ? space : null);
  if (!from) return;
  layout.remove(from,id,used);
  // A chat that stays alone is in its own space again.
  if (layout.chats(from).length < 2) groups = groups.filter(group => group !== from);
  return from;
}
// The tab goes, the agent works on. The chat is in a space of its own again.
function close(id) {
  const inUse = space.active === id,pane = layout.paneOf(space,id);
  closed.add({id,pane:pane.id,index:pane.tabs.indexOf(id),near:layout.chats(space).filter(chat => chat !== id)});
  leave(id);
  place();
  if (inUse) chats.select(space.active);
}
// The chat leaves the tree. Answer which chat of the same space takes its place.
function dropChat(id) {
  const from = leave(id);
  if (!from || from !== space || !layout.chats(space).length) return;
  place();
  return space.active;
}
function join(id, target) {
  leave(id);
  layout.insert(space,id,target);
  if (!groups.includes(space)) groups.push(space);
  shell.open(id);
  place();
  chats.select(id);
}
const shownChats = () => space ? layout.panes(space.root).map(pane => pane.active) : [];
module.exports = function createWorkspace(options) {
  ({shell,chats} = options);
  build();
  return {
    body:root.querySelector('.shell-body'),
    toggle:root.getElementById('sidebarToggle'),textWidth,themes,
    get phone() {return phone;},
    startPhone(sidebar) {
      phone = require('phone/window')({...sidebar,page:shell.page,body,area,chat:() => space && shell.ready(space.active) ? shell.current() : undefined});
    },
    show,takePanel,loaded,drop:dropChat,join,hint:drop.hint,clearHint:drop.clearHint,ghost:drop.ghost,
    place() {if (space) place()},
    paint() {if (space) paintStrips(boxes().panes)},
    shown:id => shownChats().includes(id) && !shell.frame(id)?.hidden,
    // The other chats that open together with this one.
    others:id => {
      const group = groupOf(id);
      return group ? layout.chats(group).filter(chat => chat !== id) : [];
    },
    open:id => !!space && !!layout.paneOf(space,id),
    tabs,
    icons:id => [...root.querySelectorAll(`.chat-tab[data-chat="${id}"]:is(.s-working,.s-needs,.s-waiting) .harness,.chat-tab[data-chat="${id}"].s-needs .light`)],
    snapshot:() => structuredClone(groups),
    restore(saved, known) {
      groups = (saved ?? []).map(group => layout.revive(group,known)).filter(group => layout.chats(group).length > 1);
    }
  };
};
