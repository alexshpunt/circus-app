// The open tasks of a project on a sheet without an end: each milestone with its epics, and an arrow from each task to those that
// wait for it. The user moves the view and the cards. The other cards make room, so that no card lies on another one.
const {chevron} = require('chevron');
const {STATUSES} = require('tasks/words');
const {progressBar} = require('tasks/progress');
const {place,move,makeRoom,STEP} = require('tasks/graph-order');
const {chatButton} = require('chat-button');
const {gotoButton} = require('goto-button');
const createPeek = require('tasks/peek');
const {isPhone} = require('phone/index');
const esc = text => String(text).replace(/[&<>"]/g,sign => `&#${sign.charCodeAt()};`);
const nodeOf = html => Object.assign(document.createElement('template'),{innerHTML:html}).content.firstElementChild;
const LOOSE = 'loose-',KEY = 'circus.task-graph';
const ORDER = Object.keys(STATUSES),ZOOM = {min:.2,max:1.6,far:.5},TOP = 48,MOVE_MS = 180;

/** Where the user put the cards: {project: {all: [[key, {x, y}], …], linked}}, each as the way from its place in the order. */
function stored() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; }
}

/** nameOfProject(): the key of the tasks that the view shows. For the rest see tasks/view.js. */
module.exports = function createGraph({page,ui,client,tasks,milestones,nameOfProject,holderOf,needs,openTask,openMilestone,rowMenu,show}) {
  const {icon} = needs,isOpen = task => client().isOpen(task),peekOf = createPeek({client,needs,ui});
  // camera: the corner of the view on the sheet, and its zoom. size: of the view for which the cards are in order. The way to a page and back keeps both.
  const look = ui.graph = {project:undefined,isOnlyLinked:false,camera:undefined,size:undefined};
  const kindOf = () => look.isOnlyLinked ? 'linked' : 'all';
  let moved = new Map();
  let view,sheet,lines,links = [],roots = [],nodes = new Map(),ties = [],where = new Map(),frame,isGrabbed = false;

  function read() {
    const all = tasks().filter(isOpen).sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status)),known = new Map(all.map(task => [task.number,task]));
    links = all.flatMap(({number,waits_for:waits}) => (waits ?? []).filter(from => known.has(from)).map(from => ({from,to:number})));
    const linked = new Set(links.flatMap(({from,to}) => [from,to]));
    const below = Map.groupBy(all.filter(({parent}) => parent && known.has(parent.number)),({parent}) => parent.number);
    const isIn = ({number}) => !look.isOnlyLinked || linked.has(number) || (below.get(number) ?? []).some(isIn);
    return {all:all.filter(isIn),known,below,linked,isIn};
  }
  const allBelow = (number, below) => (below.get(number) ?? []).flatMap(task => [task.number,...allBelow(task.number,below)]);

  /** The arrow of the card stands directly after the last word. */
  function titleOf(title, {isShown}) {
    const at = title.lastIndexOf(' ') + 1;
    return `<span class="graph-title">${esc(title.slice(0,at))}<span class="graph-end">${esc(title.slice(at))}<span class="row-arrow">${chevron(isShown ? '' : 'right')}</span></span></span>`;
  }
  /** A press unfolds the card, and its button goes to the page: go is {title, open(), key}. fold: see foldOf. */
  function lineOf(card, fold, go) {
    card.setAttribute('aria-expanded',fold.isShown);
    card.onclick = fold.turn;
    // As in the list: right opens, and left closes.
    card.onkeydown = event => {
      if (event.key !== (fold.isShown ? 'ArrowLeft' : 'ArrowRight')) return;
      event.preventDefault();
      fold.turn();
    };
    const line = nodeOf('<div class="graph-line"></div>');
    line.append(card,...go ? [gotoButton(go.title,go.open,go.key)] : []);
    return line;
  }
  function taskCard(task, fold) {
    const {number,title,status,parts} = task,holder = holderOf(task),holds = links.filter(({from}) => from === number).length;
    const waits = links.filter(({to}) => to === number).map(({from}) => from);
    const words = [STATUSES[status].name,waits.length && 'Waits for ' + waits.join(', '),holds && holds + (holds > 1 ? ' tasks wait for it' : ' task waits for it')].filter(Boolean).join(' · ');
    const card = nodeOf(`<button type="button" class="graph-task" data-key="row-${number}" title="${esc(number + ' ' + title + '\n' + words)}">
      <span class="graph-top">${icon(parts ? 'epic' : STATUSES[status].icon)}<span class="num">${number}</span>${parts ? `${progressBar(task)}<span>${parts.join(' of ')}</span>` : ''}</span>
      ${titleOf(title,fold)}</button>`);
    card.oncontextmenu = event => {
      event.preventDefault();
      const {left,bottom} = card.getBoundingClientRect();
      rowMenu(task,event.clientX ? {x:event.clientX,y:event.clientY} : {x:left + 12,y:bottom},card);
    };
    for (const event of ['pointerenter','focus']) card.addEventListener(event,() => light(card));
    for (const event of ['pointerleave','blur']) card.addEventListener(event,() => light());
    const line = lineOf(card,fold,{title:'Open the task ' + number,open:() => openTask(number),key:'open-' + number});
    if (holder) line.append(chatButton(holder,{press:() => show(),key:'agent-' + number}));
    return line;
  }
  /** What stands on the sheet: {key, element, inside: the nodes that belong to it}, and the cards that stand for hidden tasks in `where`. */
  function nodeFor(key, element, inside = [], hidden = []) {
    const node = {key,element,card:element.firstChild,inside,x:0,y:0};
    nodes.set(key,node);
    for (const one of [key,...hidden]) where.set(one,key);
    return node;
  }
  /** isOpen: at first. */
  function foldOf(key, isOpen = false) {
    const name = 'graph-' + key + (look.isOnlyLinked ? '-linked' : ''),isShown = ui.folds.get(name) ?? isOpen;
    return {isShown,turn() {
      const before = nodes.get(key);
      ui.folds.set(name,!isShown);
      draw(before && {key,x:before.x,y:before.y});
    }};
  }
  function itemOf(task, plan) {
    const {number} = task,inside = (plan.below.get(number) ?? []).filter(plan.isIn),fold = foldOf(number,look.isOnlyLinked && inside.length > 0),line = taskCard(task,fold);
    if (inside.length) return nodeFor(number,line,fold.isShown ? inside.map(one => itemOf(one,plan)) : [],fold.isShown ? [] : allBelow(number,plan.below));
    const node = nodeFor(number,line);
    if (fold.isShown) line.append(peekOf(number,() => {
      if (nodes.get(number) !== node || !line.isConnected) return;
      const before = {key:number,x:node.toX,y:node.toY};
      node.height = line.offsetHeight;
      arrange();
      stayAt(before);
      aim();
      settle();
    }));
    return node;
  }
  function looseOf(id, single, plan) {
    const key = LOOSE + id,fold = foldOf(key,look.isOnlyLinked);
    const card = nodeOf(`<button type="button" class="graph-task" data-key="row-${key}" title="${single.length} tasks without an epic"><span class="graph-top">${icon('task')}<span>${single.length} open</span></span>${titleOf('Tasks without an epic',fold)}</button>`);
    return nodeFor(key,lineOf(card,fold),fold.isShown ? single.map(task => itemOf(task,plan)) : [],fold.isShown ? [] : single.map(({number}) => number));
  }
  function milestoneOf(milestone, own, plan) {
    const {id,name} = milestone ?? {id:'none',name:'Without a milestone'},key = 'milestone-' + id,fold = foldOf(key,true),tops = own.filter(plan.isTop),isEpic = ({number}) => plan.below.has(number);
    const single = tops.filter(task => !isEpic(task)),isGathered = single.length > 3 && !look.isOnlyLinked;
    const card = nodeOf(`<button type="button" class="graph-task graph-milestone" data-key="${key}" title="${esc(name)}">
      <span class="graph-top">${icon(milestone ? 'flag' : 'task')}${milestone ? `${progressBar(milestone)}<span>${milestone.tasks.join(' of ')}</span>` : `<span>${own.length} open</span>`}</span>${titleOf(name,fold)}</button>`);
    const line = lineOf(card,fold,milestone && {title:'Open the milestone ' + name,open:() => openMilestone(id),key:'open-' + key});
    if (!fold.isShown) return nodeFor(key,line,[],own.map(({number}) => number));
    return nodeFor(key,line,[...(isGathered ? tops.filter(isEpic) : tops).map(task => itemOf(task,plan)),...isGathered ? [looseOf(id,single,plan)] : []]);
  }

  /* The places */
  const allIn = node => [node,...node.inside.flatMap(allIn)];
  function arrange() {
    // A wider panel must not throw all cards about.
    look.size ??= {width:Math.max(view.clientWidth,view.clientHeight * 1.4),height:view.clientHeight};
    place(roots,ties,look.size);
    move(roots,moved);
    if (!moved.size) return;
    // The card that moved last lies where the user put it, with all that belongs to it.
    const first = new Set([...moved.keys()].reverse().filter(key => nodes.has(key)).flatMap((key, at) => at ? [nodes.get(key)] : allIn(nodes.get(key))));
    makeRoom([...first],[...nodes.values()].filter(node => !first.has(node)));
  }
  function keepMoved() {
    const known = new Set([...tasks().filter(isOpen).map(({number}) => number),...milestones().map(({id}) => String(id)),'none']);
    const all = stored(),own = {...all[look.project],[kindOf()]:[...moved].filter(([key]) => known.has(key.replace(/^(loose|milestone)-/,'')))};
    if (Object.values(own).some(({length}) => length)) all[look.project] = own;
    else delete all[look.project];
    try { localStorage.setItem(KEY,JSON.stringify(all)); }
    // No state: the storage of the browser is full.
    catch (error) { console.error('The places of the cards were not stored:',error); }
  }
  function settle(isAtOnce) {
    cancelAnimationFrame(frame);
    const start = performance.now(),all = [...nodes.values()],from = all.map(({x,y}) => [x,y]);
    const isStill = isAtOnce || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const step = now => {
      const part = isStill ? 1 : Math.min((now - start) / MOVE_MS,1),done = 1 - (1 - part) ** 3;
      all.forEach((node, at) => {
        node.x = from[at][0] + (node.toX - from[at][0]) * done;
        node.y = from[at][1] + (node.toY - from[at][1]) * done;
        node.element.style.translate = node.x + 'px ' + node.y + 'px';
      });
      drawLines();
      if (part < 1) frame = requestAnimationFrame(step);
    };
    step(start);
  }

  /* The lines */
  const SVG = 'http://www.w3.org/2000/svg';
  function wayOf(a, b, tip) {
    const isRight = b.x >= a.x + a.width + 8,isLeft = b.x + b.width + 8 <= a.x,isDown = b.y > a.y;
    const [x1,y1,x2,y2,dx,dy] = isRight ? [a.x + a.width,a.y + a.height / 2,b.x,b.y + b.height / 2,1,0] : isLeft ? [a.x,a.y + a.height / 2,b.x + b.width,b.y + b.height / 2,-1,0]
      : isDown ? [a.x + a.width / 2,a.y + a.height,b.x + b.width / 2,b.y,0,1] : [a.x + a.width / 2,a.y,b.x + b.width / 2,b.y + b.height,0,-1];
    const bend = Math.max(20,(dx ? Math.abs(x2 - x1) : Math.abs(y2 - y1)) / 2),ex = x2 - dx * tip,ey = y2 - dy * tip;
    return {d:`M${x1} ${y1}C${x1 + dx * bend} ${y1 + dy * bend} ${x2 - dx * bend} ${y2 - dy * bend} ${ex} ${ey}`,
      head:`M${x2} ${y2}L${x2 - dx * 9 - dy * 5} ${y2 - dy * 9 - dx * 5}L${x2 - dx * 9 + dy * 5} ${y2 - dy * 9 + dx * 5}z`};
  }
  function drawLines() {
    const paths = [],add = (name, d, ends) => {
      const path = document.createElementNS(SVG,'path');
      path.setAttribute('class',name);
      path.setAttribute('d',d);
      path.ends = ends;
      paths.push(path);
    };
    const waits = node => {
      const own = new Set(allIn(node).map(({key}) => key));
      return ties.some(({from,to}) => own.has(to) && !own.has(from));
    };
    // What waits for a neighbour hangs on it, so it needs no line of its own.
    for (const node of nodes.values()) for (const one of node.inside) if (!waits(one)) add('graph-belongs',wayOf(node,one,0).d,[]);
    for (const {from,to} of ties) {
      const {d,head} = wayOf(nodes.get(from),nodes.get(to),6),ends = [nodes.get(from).card,nodes.get(to).card];
      add('graph-wire',d,ends);
      add('graph-tip',head,ends);
    }
    lines.replaceChildren(...paths);
  }
  /** Points out what the card waits for and what waits for it. */
  function light(card) {
    if (isGrabbed) return;
    const paths = [...lines.children],own = card ? paths.filter(({ends}) => ends.includes(card)) : [],lit = new Set(own.flatMap(({ends}) => ends));
    sheet.classList.toggle('dims',own.length > 0);
    for (const path of paths) path.classList.toggle('lit',own.includes(path));
    for (const {card:one} of nodes.values()) one.classList.toggle('lit',lit.has(one));
  }

  /* The camera */
  function aim() {
    const {x,y,zoom} = look.camera;
    sheet.style.transform = `translate(${-x * zoom}px,${-y * zoom}px) scale(${zoom})`;
    // The squares keep their size and only move along.
    view.style.backgroundPosition = `${-x * zoom}px ${-y * zoom}px`;
    sheet.classList.toggle('is-far',zoom < ZOOM.far);
    const percent = view.querySelector('[data-key=zoom-all]');
    if (percent) percent.textContent = Math.round(zoom * 100) + '%';
  }
  /** at: the place in the view that stays where it is. */
  function zoomTo(wanted, at = {x:view.clientWidth / 2,y:view.clientHeight / 2}) {
    const {x,y,zoom} = look.camera,next = Math.min(Math.max(wanted,ZOOM.min),ZOOM.max);
    look.camera = {x:x + at.x / zoom - at.x / next,y:y + at.y / zoom - at.y / next,zoom:next};
    aim();
  }
  const edges = all => ({left:Math.min(...all.map(({toX}) => toX)),top:Math.min(...all.map(({toY}) => toY)),right:Math.max(...all.map(({toX,width}) => toX + width)),bottom:Math.max(...all.map(({toY,height}) => toY + height))});
  function fit(all = [...nodes.values()], least = ZOOM.min) {
    if (!all.length) return void (look.camera = {x:0,y:0,zoom:1});
    const {left,top,right,bottom} = edges(all),width = view.clientWidth - 32,height = view.clientHeight - TOP - 16;
    const zoom = Math.max(Math.min(width / (right - left),height / (bottom - top),1),least),isWide = (right - left) * zoom > width,isHigh = (bottom - top) * zoom > height;
    look.camera = {zoom,x:isWide ? left - 16 / zoom : (left + right) / 2 - view.clientWidth / 2 / zoom,y:isHigh ? top - TOP / zoom : (top + bottom) / 2 - (TOP + height / 2) / zoom};
    aim();
  }

  function toolsOf(count) {
    const tools = nodeOf(`<div class="graph-tools"><button type="button" class="minibtn" data-key="linked" aria-pressed="${look.isOnlyLinked}" title="Show only the tasks that wait, and those that hold them up"><span>Only what waits</span><span class="count">${count}</span></button>
      <button type="button" class="minibtn" data-key="tidy" title="Put all cards back in order"><span>Tidy up</span></button>
      <span class="graph-zoom"><button type="button" class="minibtn" data-key="fit" title="Show everything (0)"><span>Fit</span></button><button type="button" class="minibtn" data-key="zoom-out" title="Smaller (−, or the wheel)" aria-label="Smaller">−</button><button type="button" class="minibtn" data-key="zoom-all" title="Back to 100%"></button><button type="button" class="minibtn" data-key="zoom-in" title="Larger (+, or the wheel)" aria-label="Larger">+</button></span></div>`);
    const on = (key, run) => {tools.querySelector(`[data-key=${key}]`).onclick = run};
    on('linked',() => {
      look.isOnlyLinked = !look.isOnlyLinked;
      look.camera = undefined;
      draw();
    });
    on('tidy',() => {
      moved.clear();
      keepMoved();
      draw();
    });
    on('fit',() => fit());
    on('zoom-out',() => zoomTo(look.camera.zoom / 1.25));
    on('zoom-all',() => zoomTo(1));
    on('zoom-in',() => zoomTo(look.camera.zoom * 1.25));
    tools.querySelector('[data-key=tidy]').hidden = !moved.size;
    tools.querySelector('.graph-zoom').hidden = !nodes.size;
    return tools;
  }

  /* The hand */
  let letGo = () => {};
  // A place on the screen, in the pixels of the view.
  const inView = length => length / (view.currentCSSZoom || 1);
  function grab(event) {
    if (event.button > 1 || !event.isPrimary || event.target.closest('.graph-tools,.chat-button,.goto-button')) return;
    // A finger on a phone moves the whole graph, also when it is on a card.
    const node = event.button === 0 && !isPhone ? [...nodes.values()].find(({element}) => element.contains(event.target)) : undefined,start = {x:event.clientX,y:event.clientY},{camera} = look;
    const from = node && {x:node.toX,y:node.toY};
    let isMoving = false;
    if (!node) event.preventDefault();
    const move = ({clientX,clientY}) => {
      const x = inView(clientX - start.x),y = inView(clientY - start.y);
      if (!isMoving && Math.hypot(x,y) < 5) return;
      if (!isMoving) {
        light();
        isMoving = isGrabbed = true;
        view.setPointerCapture(event.pointerId);
        view.classList.add('is-moving');
        node?.element.classList.add('is-held');
      }
      if (!node) {
        look.camera = {...camera,x:camera.x - x / camera.zoom,y:camera.y - y / camera.zoom};
        return aim();
      }
      const placeOn = side => Math.round((from[side] + (side === 'x' ? x : y) / camera.zoom) / STEP) * STEP - node.home[side],next = {x:placeOn('x'),y:placeOn('y')},last = moved.get(node.key);
      if (last?.x === next.x && last?.y === next.y) return;
      // The last one in the map goes before the others.
      moved.delete(node.key);
      moved.set(node.key,next);
      arrange();
      settle();
    };
    const end = () => {
      view.removeEventListener('pointermove',move);
      for (const type of ['pointerup','pointercancel']) view.removeEventListener(type,end);
      if (!isMoving) return;
      isGrabbed = false;
      view.classList.remove('is-moving');
      node?.element.classList.remove('is-held');
      if (!node) return;
      keepMoved();
      view.querySelector('[data-key=tidy]').hidden = false;
      // The end of a way is no press.
      view.addEventListener('click',click => click.stopPropagation(),{capture:true,once:true});
      setTimeout(() => view.dispatchEvent(new Event('click')));
    };
    letGo = end;
    view.addEventListener('pointermove',move);
    for (const type of ['pointerup','pointercancel']) view.addEventListener(type,end);
  }
  // Two fingers do the same as the wheel.
  let pinched;
  const apart = ([a,b]) => Math.hypot(a.clientX - b.clientX,a.clientY - b.clientY);
  function pinch(event) {
    if (event.touches.length !== 2) return;
    event.preventDefault();
    letGo();
    pinched = {far:apart(event.touches),zoom:look.camera.zoom};
  }
  function spread({touches}) {
    if (touches.length !== 2 || !pinched) return;
    const box = view.getBoundingClientRect(),[a,b] = touches;
    zoomTo(pinched.zoom * apart(touches) / pinched.far,{x:inView((a.clientX + b.clientX) / 2 - box.left),y:inView((a.clientY + b.clientY) / 2 - box.top)});
  }
  // The wheel changes the zoom at the pointer. Some mice count lines and not pixels.
  function turn(event) {
    event.preventDefault();
    const box = view.getBoundingClientRect(),by = event.deltaY * (event.deltaMode ? 33 : 1);
    zoomTo(look.camera.zoom * Math.exp(-Math.max(-150,Math.min(by,150)) / 400),{x:inView(event.clientX - box.left),y:inView(event.clientY - box.top)});
  }
  function press(event) {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key === '0') fit();
    else if (['+','='].includes(event.key)) zoomTo(look.camera.zoom * 1.25);
    else if (event.key === '-') zoomTo(look.camera.zoom / 1.25);
    else return;
    event.preventDefault();
  }

  /** still: {key, x, y} of the card that keeps its place in the view. */
  function stayAt({key,x,y}) {
    const now = nodes.get(key),by = {x:now.toX - x,y:now.toY - y};
    look.camera = {...look.camera,x:look.camera.x + by.x,y:look.camera.y + by.y};
    for (const node of nodes.values()) Object.assign(node,{x:node.x + by.x,y:node.y + by.y});
  }
  function draw(still) {
    const key = page.contains(document.activeElement) ? document.activeElement.dataset.key : undefined,old = nodes,isFirst = !view?.isConnected;
    nodes = new Map();
    where = new Map();
    const project = nameOfProject();
    if (look.project !== project) Object.assign(look,{project,camera:undefined,size:undefined});
    moved = new Map(stored()[project]?.[kindOf()]);
    const plan = read();
    plan.isTop = ({parent}) => !parent || !plan.known.has(parent.number);
    const byMilestone = Map.groupBy(plan.all,({milestone_id:id}) => id ?? null);
    roots = [...milestones(),null].flatMap(milestone => {
      const own = byMilestone.get(milestone?.id ?? null) ?? [];
      return own.some(plan.isTop) ? [milestoneOf(milestone,own,plan)] : [];
    });
    const seen = new Set();
    ties = links.map(({from,to}) => ({from:where.get(from),to:where.get(to)})).filter(({from,to}) => from && to && from !== to && !seen.has(from + ' ' + to) && seen.add(from + ' ' + to));
    view = nodeOf('<div class="graph-view" tabindex="-1"><div class="graph-sheet"></div></div>');
    sheet = view.firstChild;
    lines = document.createElementNS(SVG,'svg');
    lines.setAttribute('class','graph-lines');
    lines.setAttribute('aria-hidden','true');
    sheet.append(lines,...[...nodes.values()].map(({element}) => element));
    view.append(toolsOf(plan.linked.size));
    if (!nodes.size) view.append(nodeOf(`<div class="tasks-empty"><p>${look.isOnlyLinked ? 'No open task waits for another one.' : 'There are no open tasks.'}</p></div>`));
    page.replaceChildren(view);
    for (const node of nodes.values()) Object.assign(node,{width:node.element.offsetWidth,height:node.element.offsetHeight});
    arrange();
    for (const node of nodes.values()) {
      const before = old.get(node.key),parent = [...nodes.values()].find(({inside}) => inside.includes(node)),start = before ?? old.get(parent?.key);
      Object.assign(node,start ? {x:start.x,y:start.y} : {x:node.toX,y:node.toY});
    }
    if (!look.camera || !old.size) fit(undefined,.7);
    else if (still) stayAt(still);
    settle(isFirst || !old.size);
    aim();
    view.onpointerdown = grab;
    view.onkeydown = press;
    view.addEventListener('wheel',turn,{passive:false});
    view.addEventListener('touchstart',pinch,{passive:false});
    view.addEventListener('touchmove',spread,{passive:true});
    if (key) page.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({preventScroll:true});
  }
  return {draw};
};
