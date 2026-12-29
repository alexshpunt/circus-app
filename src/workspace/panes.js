// Views with tabs next to each other and below each other in a box, as the chats in a window are. For the page of an extension.
const layout = require('workspace/layout');
const {createTab,chooseTab,followRow} = require('tabs/look');
const least = {row:280,column:200};
const idOf = tab => tab.dataset.key;

/**
 * box: gets the panes. viewOf(id): the element of a view, which stays in the box until it closes. describe(id): {icon, name, title},
 * icon as HTML. zoom(): the scale of the page. rooms(): {left, right}, the room in the first row that the buttons of the page take.
 * outside: {hint(x, y, id), join(id, target), clearHint()}, a place outside the box that takes a tab too. changed(): after each change.
 */
module.exports = function createPanes({box,viewOf,describe,zoom = () => 1,rooms = () => ({left:0,right:0}),outside,changed}) {
  const style = document.createElement('style');
  style.textContent = require('workspace/tile-styles') + `
.tab-panes {position:relative;flex:1;min-width:0;min-height:0;overflow:hidden}
.tab-panes>.tab-bar {position:absolute;border-bottom:1px solid var(--sidebar-rule);padding-inline:8px}
.tab-panes>.tab-bar.beside {border-left:1px solid var(--sidebar-rule)}
.tab-panes>.pane-view {position:absolute;overflow:hidden}
.tab-panes>.pane-view[hidden] {display:none}
.moving-tab iframe {pointer-events:none}`;
  document.head.append(style);
  const layer = document.createElement('div');
  layer.className = 'tab-panes';
  layer.innerHTML = '<div class="drop-preview" hidden></div><div class="drop-line" hidden></div><div class="drag-ghost" hidden></div>';
  box.append(layer);
  const bars = new Map(),tabs = new Map(),used = [];
  let space;

  function stripAt(x,y) {
    for (const pane of layout.panes(space.root)) {
      const bar = bars.get(pane.id),{left,right,top,bottom} = bar.getBoundingClientRect();
      if (x >= left && x < right && y >= top && y < bottom) return {pane,strip:bar.firstElementChild};
    }
  }
  const inner = require('workspace/drop')({area:layer,root:layer,page:window,least,zoom,current:() => space,stripAt,idOf});
  // The place is in this box, or in the side panel next to it.
  const drop = {
    ghost:inner.ghost,
    hint(x,y,id) {
      outside?.clearHint();
      const place = inner.hint(x,y,id);
      if (place) return place;
      const away = outside?.hint(x,y,id);
      return away && {away};
    },
    clearHint() {
      inner.clearHint();
      outside?.clearHint();
    }
  };
  function join(id,target) {
    if (target.away) return outside.join(id,target.away);
    show(id,target);
  }
  const sashes = require('workspace/sashes')({area:layer,least,zoom,place:() => paint()});
  require('workspace/tab-drag')({area:layer,selector:'.tab',idOf,page:window,root:document,body:document.body,describe,drop,join});

  function barOf(pane) {
    if (!bars.has(pane.id)) {
      const bar = document.createElement('div');
      bar.className = 'tab-bar';
      bar.innerHTML = '<div class="tab-row" role="tablist" aria-label="Open files"></div>';
      followRow(bar.firstElementChild);
      layer.append(bar);
      bars.set(pane.id,bar);
    }
    return bars.get(pane.id);
  }
  function tabOf(id) {
    if (!tabs.has(id)) {
      const tab = createTab(),{icon,name,title = name} = describe(id),words = tab.querySelector('bdi');
      tab.dataset.key = id;
      tab.firstElementChild.insertAdjacentHTML('afterbegin',icon);
      words.textContent = words.dataset.name = name;
      tab.firstElementChild.title = title;
      tab.firstElementChild.onclick = () => show(id);
      Object.assign(tab.lastElementChild,{title:'Close tab',onclick:() => close(id)});
      tab.lastElementChild.setAttribute('aria-label','Close ' + name);
      // The middle button closes a tab, as in the window.
      tab.onauxclick = event => {if (event.button === 1) close(id)};
      tabs.set(id,tab);
    }
    return tabs.get(id);
  }
  function paint() {
    const {panes,sashes:lines} = space ? layout.boxes(space) : {panes:[],sashes:[]},{clientWidth:wide,clientHeight:high} = layer,room = rooms();
    for (const [id,bar] of bars) if (!panes.some(({pane}) => pane.id === id)) {
      bar.remove();
      bars.delete(id);
    }
    const open = panes.flatMap(({pane}) => pane.tabs);
    for (const [id,tab] of tabs) if (!open.includes(id)) {
      tab.remove();
      tabs.delete(id);
    }
    for (const {pane,x,y,w,h} of panes) {
      const bar = barOf(pane),strip = bar.firstElementChild,own = pane.tabs.map(tabOf);
      if (own.length !== strip.children.length || own.some((tab,at) => strip.children[at] !== tab)) strip.replaceChildren(...own);
      const left = Math.round(x * wide),width = Math.round((x + w) * wide) - left,top = Math.round(y * high);
      Object.assign(bar.style,{left:left + 'px',top:top + 'px',width:width + 'px',paddingLeft:(!x && !y ? 8 + room.left : 8) + 'px',
        paddingRight:(!y && x + w > .999 ? 8 + room.right : 8) + 'px'});
      bar.classList.toggle('beside',x > 0);
      for (const id of pane.tabs) {
        const view = viewOf(id),isShown = id === pane.active;
        chooseTab(tabOf(id),isShown);
        tabOf(id).classList.toggle('in-use',panes.length > 1 && id === space.active);
        view.classList.add('pane-view');
        // A frame loads anew when it moves in the page, so the view only goes in once.
        if (view.parentElement !== layer) put(view);
        view.hidden = !isShown;
        const from = top + bar.offsetHeight;
        Object.assign(view.style,{left:left + (x > 0 ? 1 : 0) + 'px',top:from + 'px',width:width - (x > 0 ? 1 : 0) + 'px',height:Math.round((y + h) * high) - from + 'px'});
      }
    }
    sashes.paint(lines);
  }
  // A view that is in the document already keeps its frame.
  function put(view) {
    if (view.isConnected && layer.isConnected && layer.moveBefore) layer.moveBefore(view,null);
    else layer.append(view);
  }
  function mark(id) {
    if (used.includes(id)) used.splice(used.indexOf(id),1);
    used.push(id);
  }
  /** target: a place of hint(), by default the pane in use. */
  function show(id,target) {
    const known = space && layout.paneOf(space,id);
    if (!space) space = layout.single(id);
    else if (known && target && (target.side || known !== target.pane || target.index !== undefined)) {
      layout.remove(space,id,used);
      layout.insert(space,id,target);
    } else if (!known) layout.insert(space,id,target ?? {pane:layout.paneOf(space,space.active)});
    layout.paneOf(space,id).active = space.active = id;
    mark(id);
    paint();
    changed();
  }
  /** Takes the tab away. The view stays where it is, for another place. */
  function take(id) {
    if (!space || !layout.paneOf(space,id)) return;
    if (layout.chats(space).length === 1) space = undefined;
    else layout.remove(space,id,used);
    const view = viewOf(id);
    view.classList.remove('pane-view');
    view.hidden = false;
    for (const name of ['left','top','width','height']) view.style[name] = '';
    paint();
    changed();
  }
  function close(id) {
    const view = viewOf(id);
    take(id);
    if (view.parentElement === layer) view.remove();
  }
  // The pane that the user works in is the active one.
  layer.addEventListener('pointerdown',({target}) => use(target),true);
  layer.addEventListener('focusin',({target}) => use(target));
  function use(target) {
    if (!space || target.closest('.tab')) return;
    const pane = layout.panes(space.root).find(pane => bars.get(pane.id).contains(target) || viewOf(pane.active).contains(target));
    if (!pane || pane.active === space.active) return;
    space.active = pane.active;
    mark(pane.active);
    paint();
    changed();
  }
  new ResizeObserver(() => paint()).observe(layer);
  return {
    show,take,close,paint,
    /** For a drag that starts in the sidebar. */
    landing:{hint:drop.hint,clearHint:drop.clearHint,join},
    active:() => space?.active,
    ids:() => space ? layout.chats(space) : [],
    snapshot:() => space && structuredClone(space),
    restore(next,known) {
      const back = next && layout.chats(next).some(known) && layout.revive(next,known);
      space = back || undefined;
      paint();
      changed();
    }
  };
};
