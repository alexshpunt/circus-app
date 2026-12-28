// The tabs of the chats. Each pane has a strip over the header of its chat, exactly where the chat has its name.
const strips = new Map();
const idOf = tab => tab.dataset.chat;
const tabOf = id => root.querySelector(`.chat-tab[data-chat="${id}"]`);

function paintStrips(panes) {
  for (const [id,strip] of strips) {
    if (panes.some(({pane}) => pane.id === id)) continue;
    strip.remove();
    strips.delete(id);
  }
  for (const {pane,x,y,w} of panes) {
    let strip = strips.get(pane.id);
    if (!strip) {
      strip = document.createElement('div');
      strip.className = 'chat-strip';
      strip.setAttribute('role','tablist');
      strip.setAttribute('aria-label','Chats');
      strips.set(pane.id,strip);
      area.append(strip);
    }
    strip.pane = pane;
    strip.classList.toggle('covered',pane.active === covered);
    strip.at = {x,y,w};
    const tabs = pane.tabs.map(id => paintTab(tabIn(strip,id) ?? createTab(id),pane));
    if (tabs.some((tab,index) => strip.children[index] !== tab) || strip.children.length > tabs.length) {
      strip.replaceChildren(...tabs);
    }
    tellWidth(strip,pane.active);
    fitStrip(pane.active);
  }
}
// Over an expanded side panel the chat keeps only the room that its tabs need. The page of the chat cannot see them.
function tellWidth(strip, id) {
  const page = shell.ready(id) && shell.frame(id)?.contentDocument;
  if (!page) return;
  const {scrollLeft} = strip,{maxWidth} = strip.style;
  strip.hidden = false;
  strip.style.maxWidth = 'none';
  const {width} = strip.getBoundingClientRect();
  strip.style.maxWidth = maxWidth;
  strip.scrollLeft = scrollLeft;
  // One pixel more, so that a rounded width never cuts a name.
  if (width) page.documentElement.style.setProperty('--chats-width',Math.ceil(width)+1+'px');
}
const tabIn = (strip,id) => [...strip.children].find(tab => tab.dataset.chat === id);

function createTab(id) {
  const tab = document.createElement('div');
  tab.dataset.chat = id;
  tab.innerHTML = `<span class="light" aria-hidden="true"></span><button role="tab"><bdi></bdi></button>
    <button class="dismiss" tabindex="-1">${require('cross').cross}</button>`;
  return tab;
}
function paintTab(tab, pane) {
  const id = tab.dataset.chat,{name,icon,fill,title,classes,launcher} = chats.describe(id);
  const [,button,dismiss] = tab.children,label = button.querySelector('bdi');
  const current = id === space.active,shown = id === pane.active;
  // The light that is lit does not blink again.
  const state = /\bs-\w+/.exec(classes)?.[0];
  const kept = state && tab.classList.contains(state);
  const next = ['chat-tab topic',classes,kept && tab.classList.contains('steady') && 'steady',shown && 'shown',
    current && 'current',tab.classList.contains('open') && current && 'open',tab.classList.contains('dragged') && 'dragged']
    .filter(Boolean).join(' ');
  if (tab.className !== next) tab.className = next;
  tab.style.setProperty('--chat-fill',fill || 'none');
  if (tab.icon !== icon) {
    button.querySelector('.harness')?.remove();
    button.insertAdjacentHTML('afterbegin',tab.icon = icon);
  }
  if (label.textContent !== name) label.textContent = name;
  button.title = current ? launcher ? name : 'Name, icon and color: '+title : title;
  button.disabled = launcher && layout.chats(space).length < 2;
  button.setAttribute('aria-selected',shown);
  button.tabIndex = shown ? 0 : -1;
  dismiss.title = 'Close tab: '+name+'. The agent keeps working.';
  dismiss.setAttribute('aria-label','Close tab: '+name);
  return tab;
}
// The name in the chat knows about the side panel, the buttons of the window and the button of the sidebar.
function fitStrip(id) {
  const frame = shell.frame(id),strip = tabOf(id)?.parentElement;
  if (!strip) return;
  const {x,y,w} = strip.at;
  let left = 6,right = 138;
  if (frame && !frame.hidden) {
    const name = frame.contentDocument.getElementById('paneTitle').getBoundingClientRect();
    strip.hidden = !name.width;
    if (!name.width) return;
    left = name.left+(x > 0 ? 1 : 0);
    right = frame.contentWindow.innerWidth-name.right;
  }
  Object.assign(strip.style,{left:`calc(${share(x)} + ${left}px)`,top:`calc(${share(y)} + ${y > 0 ? 1 : 0}px)`,
    maxWidth:`calc(${share(w)} - ${left+right}px)`});
  revealTab(strip,id);
}
// A row that is too short scrolls. The shown tab comes into view when it changes or the row gets another width.
function revealTab(strip, id) {
  const key = id+' '+strip.clientWidth+' '+strip.children.length;
  if (strip.revealed === key) return;
  strip.revealed = key;
  const tab = tabOf(id),end = tab.offsetLeft+tab.offsetWidth;
  strip.scrollLeft = Math.min(tab.offsetLeft,Math.max(strip.scrollLeft,end-strip.clientWidth));
}

function clickTab(event) {
  const tab = event.target.closest('.chat-tab');
  if (!tab) return;
  const id = tab.dataset.chat;
  if (event.target.closest('.dismiss')) return close(id);
  if (id !== space.active) return chats.select(id);
  if (!chats.describe(id).launcher) shell.frame(id).contentWindow.demo.look.toggle();
}
// The new chat stands next to the others, as a new tab in a browser.
function openTab() {
  const id = chats.fresh();
  if (layout.paneOf(space,id)) return chats.select(id);
  join(id,{pane:layout.paneOf(space,space.active)});
}
// A closed chat goes back to the chats that it was with, and to its old place while that pane is there.
const closed = require('tabs/closed')(({id}) => chats.has(id));
function reopenTab() {
  const {id,pane,index,near} = closed.take(),peer = near.find(chats.has);
  if (peer && !groupOf(id) && !layout.paneOf(space,peer)) chats.select(peer);
  if (groupOf(id) || !peer || !layout.paneOf(space,peer)) return chats.select(id);
  join(id,{pane:layout.panes(space.root).find(entry => entry.id === pane) ?? layout.paneOf(space,peer),index});
}
let tabs;
function listenToTabs() {
  require('workspace/tab-drag')({area,selector:'.chat-tab',idOf,page:shell.page,root,body,describe:chats.describe,drop,join});
  area.addEventListener('click',clickTab);
  // The side panel of the chat has tabs too. The last closed one of both comes back.
  const panel = () => shell.current().demo.panelTabs?.();
  tabs = require('tabs')({area,root:body,page:shell.page,selector:'.chat-tab',strip:'.chat-strip',idOf,
    rowOf:id => layout.paneOf(space,id),
    current:() => layout.paneOf(space,space.active),
    order:() => layout.chats(space),
    // A chat alone in its space has nothing to go back to.
    closable:() => layout.chats(space).length > 1,
    select:chats.select,
    focus:id => tabOf(id).querySelector('[role=tab]').focus(),
    close,open:openTab,repaint:place,
    canReopen:() => !!(closed.at() || panel()?.at()),
    reopen:() => (panel()?.at() ?? 0) > closed.at() ? panel().reopen() : reopenTab()});
}
