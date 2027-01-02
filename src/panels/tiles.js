// The tabs of a side panel next to each other and below each other, as the chats in a window.
// The first pane has its tabs in the header of the panel. The other panes of the first row have theirs over the
// same header, and a lower pane has a bar of its own. In a panel over the whole chat each pane has a bar.
const layout = require('workspace/layout');
const {chooseTab,followRow} = require('tabs/look');
const least = {row:280,column:200};
const idOf = tab => tab.dataset.key;

module.exports = function createTiles({main,header,first,buttons,zoom,tabOf,viewOf,nameOf,composerIcon,use,add,room,widen,narrow,changed}) {
  const style = document.createElement('style');
  style.textContent = require('workspace/tile-styles') + require('panels/tile-styles');
  document.head.append(style);
  const layer = document.createElement('div');
  layer.className = 'panel-tiles';
  layer.innerHTML = '<div class="drop-preview" hidden></div><div class="drop-line" hidden></div><div class="drag-ghost" hidden></div>';
  main.append(layer);
  const bars = new Map(), used = [];
  // inset: the tab whose view leaves room at its top, for the bar of the search.
  let space, open = false, inset = {height:0};

  const rowOf = pane => bars.get(pane.id)?.firstElementChild ?? first;
  const within = ({left,right,top,bottom},x,y) => x >= left && x < right && y >= top && y < bottom;
  function stripAt(x,y) {
    const panes = layout.panes(space.root), over = panes.find(pane => bars.has(pane.id) && within(bars.get(pane.id).getBoundingClientRect(),x,y));
    if (over) return {pane:over,strip:rowOf(over)};
    const frame = header.getBoundingClientRect();
    if (!bars.has(panes[0].id) && within({...frame.toJSON(),right:buttons.getBoundingClientRect().left},x,y)) return {pane:panes[0],strip:first};
  }
  const drop = require('workspace/drop')({area:layer,root:layer,page:window,least,zoom,current:() => space,stripAt,idOf,
    // The panel gets wider for a pane at the side.
    fits:(box,dir,size) => Math.max(size,dir === 'row' ? box.w * room() : 0) >= 2 * least[dir]});
  const sashes = require('workspace/sashes')({area:layer,least,zoom,place:() => paint()});
  require('workspace/tab-drag')({area:main,selector:'.pane-tab',idOf,page:window,root:document,body:document.body,
    describe:key => ({icon:'',name:nameOf(key)}),drop,join});

  /**
   * A part of a view goes into a tab of its own when the user drags it to a place of the panel. area and selector: the
   * parts. open(part) opens the tab and returns its key.
   */
  const takeOut = ({area,selector,nameOf:name,open:give}) => require('workspace/tab-drag')({area,selector,idOf:part => part,page:window,root:document,
    body:document.body,describe:part => ({icon:'',name:name(part)}),drop,join:(part,target) => join(give(part),target)});

  /** For a drag that starts outside the panel, such as in a page beside it: the same places as for its own tabs. */
  const landing = give => ({hint:(x,y) => open && space ? drop.hint(x,y) : undefined,clearHint:drop.clearHint,join:(part,target) => join(give(part),target)});

  function barOf(pane) {
    if (bars.has(pane.id)) return bars.get(pane.id);
    const bar = document.createElement('div');
    bar.className = 'pane-head pane-bar';
    bar.innerHTML = `<div class="pane-tabs tab-row" role="tablist" aria-label="Side panel"></div><button class="icon-button" title="New tab" aria-label="New tab">${composerIcon('plus')}</button>`;
    bar.lastElementChild.onclick = () => add(bar.pane);
    followRow(bar.firstElementChild);
    layer.append(bar);
    bars.set(pane.id,bar);
    return bar;
  }
  // A view in the document of the panel is a share of it. The history and the draft are cells of the window.
  function placeView(view,box) {
    const cell = view.parentElement.id !== 'documents', names = ['left','top','width','height'];
    if (!cell) return Object.assign(view.style,{position:'absolute'},Object.fromEntries(names.map(name => [name,box[name] + 'px'])));
    Object.assign(view.style,{placeSelf:'start',marginLeft:box.left + 'px',marginTop:box.top + 'px',width:box.width + 'px',height:box.height + 'px'});
  }
  function clearView(view) {
    for (const name of ['position','left','top','placeSelf','marginLeft','marginTop','width','height']) view.style[name] = '';
  }
  const reserved = () => (layer.getBoundingClientRect().right - buttons.getBoundingClientRect().left) / zoom();
  // The last pane of the first row needs room for a tab next to the buttons.
  const needs = ({x,y,w}) => x > 0 && !y && x + w > .999 ? Math.max(least.row,reserved() + 140) : least.row;
  function paint() {
    const {panes,sashes:lines} = open && space ? layout.boxes(space) : {panes:[],sashes:[]};
    const tiled = panes.length > 1, own = tiled && main.matches('.expanded:not(.compact-pane)');
    main.classList.toggle('tiled',tiled || inset.height > 0);
    main.classList.toggle('own-bars',own);
    const css = getComputedStyle(main), bar = parseFloat(css.getPropertyValue('--bar-height')) * (parseFloat(css.getPropertyValue('--caption-scale')) || 1);
    const {clientWidth:wide,clientHeight:high} = layer;
    for (const [id,element] of bars) if (space && !panes.some(({pane},index) => pane.id === id && (index || own))) {
      element.remove();
      bars.delete(id);
    }
    for (const key of space ? layout.chats(space) : []) clearView(viewOf(key));
    panes.forEach(({pane,x,y,w,h},index) => {
      const line = x > 0 ? 1 : 0, left = Math.round(x * wide) + line, width = Math.round((x + w) * wide) - left;
      const top = Math.round(y * high), inside = own || y > 0, strip = index || own ? barOf(pane).firstElementChild : first;
      const tabs = pane.tabs.map(tabOf);
      if (tabs.length !== strip.children.length || tabs.some((tab,at) => strip.children[at] !== tab)) strip.replaceChildren(...tabs);
      for (const tab of tabs) {
        const key = idOf(tab), inUse = key === space.active;
        chooseTab(tab,key === pane.active);
        tab.classList.toggle('current',inUse);
        tab.classList.toggle('in-use',tiled && inUse);
      }
      if (strip === first) {
        const start = (first.getBoundingClientRect().left - layer.getBoundingClientRect().left) / zoom();
        first.style.maxWidth = tiled && w < 1 ? Math.max(40,width - start - 40) + 'px' : '';
      } else {
        const element = bars.get(pane.id);
        element.pane = pane;
        // The buttons of the panel and of the window stay free in the first row.
        const taken = !inside && x + w > .999 ? reserved() : 0;
        Object.assign(element.style,{left:left + 'px',top:top - (inside ? 0 : bar) + 'px',width:width - taken + 'px'});
        element.classList.toggle('beside',x > 0);
        element.classList.toggle('inside',inside);
      }
      const head = inside ? bar : 0, extra = pane.active === inset.key ? inset.height : 0;
      if (tiled || extra) placeView(viewOf(pane.active),{left,top:top + head + extra,width,height:Math.round((y + h) * high) - top - head - extra});
      if (extra) Object.assign(inset.bar.style,{left:left + 'px',top:top + head + 'px',width:width + 'px'});
    });
    sashes.paint(lines);
    changed();
  }
  new ResizeObserver(() => paint()).observe(layer);

  const recent = keys => used.findLast(key => keys.includes(key)) ?? keys.at(-1);
  function take(key) {
    const pane = space && layout.paneOf(space,key);
    if (!pane) return;
    clearView(viewOf(key));
    const shown = pane.active === key;
    layout.remove(space,key);
    if (!layout.chats(space).length) return void (space = undefined);
    if (shown && pane.tabs.length) pane.active = recent(pane.tabs);
    if (space.active === key || !layout.paneOf(space,space.active)) space.active = recent(layout.chats(space));
    space.active = layout.paneOf(space,space.active).active;
    if (layout.panes(space.root).length === 1) narrow();
  }
  function join(key,target) {
    take(key);
    layout.insert(space,key,target);
    widen(Math.min(room(),Math.ceil(Math.max(...layout.boxes(space).panes.map(box => needs(box) / box.w)))));
    use(key);
  }
  // The pane that the user works in is the active one: its keys, its settings and its new tabs.
  function press(event) {
    if (!open || !space) return;
    const {target} = event, pane = layout.panes(space.root).find(entry => viewOf(entry.active)?.contains(target) || bars.get(entry.id)?.contains(target));
    if (!pane || pane.active === space.active || target.closest('.pane-tab')) return;
    space.active = pane.active;
    use(pane.active,true);
  }
  main.addEventListener('pointerdown',press,true);
  main.addEventListener('focusin',press);

  return {
    paint(value = open) {
      open = value;
      paint();
    },
    // A new view comes into the pane in use, or into the given place.
    show(key,target) {
      const known = space && layout.paneOf(space,key);
      if (!space) space = layout.single(key);
      else if (known && target && known !== target.pane) {
        take(key);
        layout.insert(space,key,target);
      } else if (!known) layout.insert(space,key,target ?? {pane:layout.paneOf(space,space.active)});
      layout.paneOf(space,key).active = space.active = key;
      if (used.includes(key)) used.splice(used.indexOf(key),1);
      used.push(key);
    },
    take,takeOut,landing,layer,
    /** The bar lies over the top of this view, which begins below it. A height of 0 ends that. */
    room(key,height,bar) {
      if (inset.key === key && inset.height === height) return;
      inset = {key,height,bar};
      paint();
    },
    /** Other panes take the place of these, which the caller keeps. */
    swap(next) {
      const before = space;
      for (const key of before ? layout.chats(before) : []) clearView(viewOf(key));
      space = next;
      return before;
    },
    snapshot:() => structuredClone(space),
    restore(next) {
      space = next;
    },
    first:() => space && layout.panes(space.root)[0],
    paneOf:key => space && layout.paneOf(space,key),
    pane:id => space && layout.panes(space.root).find(pane => pane.id === id),
    /** Whether the first row has several panes, which share the header of the panel. */
    isBeside:() => !!space && layout.boxes(space).panes[0].w < .999,
    // The tabs of all panes.
    order:() => space ? layout.chats(space) : [],
    shown:() => space ? layout.panes(space.root).map(pane => pane.active) : [],
    active:() => space?.active
  };
};
