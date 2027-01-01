// The tabs of the chats. Each pane has a strip over the header of its chat, exactly where the chat has its name.
const {createTab:drawTab,nameTab,chooseTab,followRow} = require('tabs/look');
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
      strip.className = 'chat-strip tab-row';
      strip.showChosen = followRow(strip);
      strip.setAttribute('role','tablist');
      strip.setAttribute('aria-label','Chats');
      strips.set(pane.id,strip);
      area.append(strip);
    }
    strip.pane = pane;
    strip.classList.toggle('covered',pane.active === covered && isHidden());
    strip.at = {x,y,w};
    const tabs = pane.tabs.map(id => paintTab(tabIn(strip,id) ?? createTab(id),pane,panes.length > 1));
    if (tabs.some((tab,index) => strip.children[index] !== tab) || strip.children.length > tabs.length) {
      strip.replaceChildren(...tabs);
    }
    const {scrollLeft} = strip;
    tellWidth(strip,pane.active);
    fitStrip(pane.active);
    strip.scrollLeft = scrollLeft;
  }
}
// Over an expanded side panel the chat keeps only the room that its tabs need. The page of the chat cannot see them.
function tellWidth(strip, id) {
  const page = shell.ready(id) && shell.frame(id)?.contentDocument;
  if (!page) return;
  page.body.classList.toggle('several-chats',strip.children.length > 1);
  const {maxWidth} = strip.style;
  strip.hidden = false;
  strip.style.maxWidth = 'none';
  const {width} = strip.getBoundingClientRect();
  strip.style.maxWidth = maxWidth;
  // One pixel more, so that a rounded width never cuts a name.
  if (width) page.documentElement.style.setProperty('--chats-width',Math.ceil(width)+1+'px');
}
const tabIn = (strip,id) => [...strip.children].find(tab => tab.dataset.chat === id);

function createTab(id) {
  const tab = drawTab();
  tab.dataset.chat = id;
  tab.insertAdjacentHTML('afterbegin','<span class="light" aria-hidden="true"></span>');
  return tab;
}
function paintTab(tab, pane, isSplit) {
  const id = tab.dataset.chat,{name,icon,fill,title,classes,launcher} = chats.describe(id);
  const [,button,dismiss] = tab.children;
  const current = id === space.active,shown = id === pane.active;
  // The light that is lit does not blink again.
  const state = /\bs-\w+/.exec(classes)?.[0];
  const kept = state && tab.classList.contains(state);
  const next = ['tab chat-tab topic',classes,kept && tab.classList.contains('steady') && 'steady',shown && 'shown',
    current && 'current',current && isSplit && 'in-use',tab.classList.contains('open') && current && 'open',tab.classList.contains('dragged') && 'dragged']
    .filter(Boolean).join(' ');
  if (tab.className !== next) tab.className = next;
  tab.style.setProperty('--tab-fill',fill || 'none');
  nameTab(tab,name,icon);
  button.title = current && launcher ? name : title;
  chooseTab(tab,shown);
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
  const {maxWidth} = strip.style;
  Object.assign(strip.style,{left:`calc(${share(x)} + ${left}px)`,top:`calc(${share(y)} + ${y > 0 ? 1 : 0}px)`,
    maxWidth:`calc(${share(w)} - ${left+right}px)`});
  // A width that changes twice in one frame can cut the scroll, and the row sees only the last one.
  if (strip.style.maxWidth !== maxWidth) strip.showChosen();
}

function clickTab(event) {
  const tab = event.target.closest('.chat-tab');
  if (!tab) return;
  const id = tab.dataset.chat;
  if (event.target.closest('.dismiss')) return close(id);
  if (id !== space.active) return chats.select(id);
  // A press on its tab closes the card of the settings, and does nothing else.
  if (tab.classList.contains('open')) shell.frame(id).contentWindow.demo.look.toggle();
}
// The name, the icon and the color of a chat open at its tab.
function openLook(id) {
  if (id !== space.active) chats.select(id);
  const toggle = () => shell.frame(id).contentWindow.demo.look.toggle();
  if (shell.ready(id)) toggle();
  else shell.open(id).addEventListener('load',toggle,{once:true});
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
  // A press on the tab in use opens its settings, so its tooltip says that.
  area.addEventListener('tooltip',({target,detail}) => {
    const tab = target.closest('.chat-tab:not(.current)');
    if (tab && target.matches('[role=tab]')) detail.content = chats.tip(tab.dataset.chat) ?? detail.content;
  });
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
    // Nothing was sent from a new chat, so it has no settings yet.
    rows:id => chats.describe(id).launcher ? [] : [{name:'Name, Icon and Color',run:() => openLook(id)},{}],
    canReopen:() => !!(closed.at() || panel()?.at()),
    reopen:() => (panel()?.at() ?? 0) > closed.at() ? panel().reopen() : reopenTab()});
}
