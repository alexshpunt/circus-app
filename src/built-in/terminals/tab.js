// The tab Terminals: the names of all terminals in one bar, and below it one terminal or all that run.
const createPane = require('./pane');
const {nameOf,factsOf} = require('./text');

const TICK = 1000;

function create(tag, properties = {}, ...children) {
  const node = Object.assign(document.createElement(tag),properties);
  node.append(...children);
  return node;
}
const drawing = markup => document.createRange().createContextualFragment(markup);

/** Returns {paint(), drawEntry(box), entryKey()}. */
module.exports = function createTab(circus, look) {
  const {kit,chat} = circus,{terminals} = chat,{clock} = kit;
  const tab = circus.addTab({name:'Terminals',icon:'terminal',open:() => show()}),{box} = tab;
  // stopping, taken: ids. faults: why a stop failed.
  const stopping = new Set(),taken = new Set(),faults = new Map(),panes = new Map();
  let current,ticks,drawnNames,drawnView;

  const known = () => terminals.list(),running = () => known().filter(({isRunning}) => isRunning);
  const find = id => known().find(one => one.id === id);
  const button = (className, title, press) => {
    const node = create('button',{type:'button',className,title});
    node.setAttribute('aria-label',title);
    node.addEventListener('click',press);
    return node;
  };
  const names = create('div',{className:'term-names'}),ended = button('term-ended','Terminals that ended',openEnded);
  const step = button('icon-button','Show the step that started it',showStep),stop = button('icon-button','Stop this terminal',() => end(current));
  names.setAttribute('role','tablist');
  step.append(drawing(kit.goto));
  stop.append(drawing(kit.icon('stop')));
  const bar = create('div',{className:'review-bar term-bar'},names,ended,step,stop),view = create('div',{className:'term-view'});
  const empty = create('div',{className:'term-empty'},create('strong',{textContent:'Nothing runs in the background'}),
    create('span',{textContent:'A server, a build or a test run that the agent leaves running shows here.'}));
  box.classList.add('term-tab');
  box.append(bar,view,empty);
  box.addEventListener('keydown',event => {
    if (event.key !== 'F6') return;
    event.preventDefault();
    event.stopPropagation();
    if (names.contains(event.target)) panes.get(current)?.focus();
    else names.querySelector('[aria-selected=true]')?.focus();
  },true);
  names.addEventListener('keydown',event => {
    const way = {ArrowLeft:-1,ArrowRight:1}[event.key];
    if (!way) return;
    event.preventDefault();
    const all = [...names.children],next = all[(all.indexOf(document.activeElement) + way + all.length) % all.length];
    choose(next.dataset.id,false);
    nameButton(next.dataset.id)?.focus();
  });
  look.watch(now => {
    panes.forEach(pane => pane.dress(now));
    paint();
  });

  const nameButton = id => [...names.children].find(node => node.dataset.id === id);
  // An ended one stands in the bar only while it shows. The others are in a menu, so that the bar stays short.
  function drawNames() {
    const all = known(),shown = all.filter(({id,isRunning}) => isRunning || id === current),others = all.filter(({isRunning}) => !isRunning);
    const key = JSON.stringify([shown.map(one => [one.id,nameOf(one),one.isRunning]),current,others.length]);
    if (key === drawnNames) return;
    drawnNames = key;
    const hadFocus = names.contains(document.activeElement);
    names.replaceChildren(...shown.map(terminal => {
      const {id,isRunning,exit,command} = terminal,isCurrent = id === current;
      const node = button(isRunning ? '' : 'over',command,() => choose(id,true));
      node.dataset.id = id;
      node.setAttribute('role','tab');
      node.setAttribute('aria-selected',isCurrent);
      node.setAttribute('aria-pressed',isCurrent);
      node.setAttribute('aria-label',nameOf(terminal) + (isRunning ? '' : exit ? ', failed' : ', ended'));
      node.tabIndex = isCurrent ? 0 : -1;
      node.append(create('span',{textContent:nameOf(terminal)}));
      return node;
    }));
    ended.hidden = !others.length;
    ended.replaceChildren(create('span',{textContent:'Ended ' + others.length}),
      drawing('<span class="chevron" aria-hidden="true"><svg viewBox="0 0 10 6"><path d="m1 1 4 4 4-4"/></svg></span>'));
    const own = nameButton(current);
    own?.scrollIntoView({block:'nearest',inline:'nearest'});
    if (hadFocus) own?.focus({preventScroll:true});
  }
  function openEnded() {
    kit.menu({anchor:ended,align:'right',onPick:row => row.run(),
      items:known().filter(({isRunning}) => !isRunning).map(terminal => ({name:nameOf(terminal),key:factsOf(terminal,clock.now()),lead:kit.icon('terminal'),run:() => choose(terminal.id,true)}))});
  }

  function headOf(terminal) {
    const over = button('icon-button','Stop ' + nameOf(terminal),() => end(terminal.id));
    over.append(drawing(kit.icon('stop')));
    return create('header',{className:'term-head'},drawing(kit.icon('terminal')),create('strong',{textContent:nameOf(terminal)}),over);
  }
  const isTiled = () => look.get().layout === 'tiles' && find(current)?.isRunning;
  function paneOf(terminal) {
    let pane = panes.get(terminal.id);
    if (pane) return pane;
    pane = createPane({terminal,look,clock,head:headOf(terminal),attach:options => terminals.attach(terminal.id,options),
      act:{changed:paint,stop:end,take(id, on) { on ? taken.add(id) : taken.delete(id); paint(); }}});
    pane.box.addEventListener('focusin',() => {
      if (current === terminal.id) return;
      current = terminal.id;
      paint();
    });
    panes.set(terminal.id,pane);
    view.append(pane.box);
    return pane;
  }
  function drawView() {
    const tiled = isTiled(),shown = tiled ? running() : [find(current)];
    view.classList.toggle('tiled',!!tiled);
    view.dataset.count = shown.length;
    const key = shown.map(({id}) => id).join();
    shown.forEach(paneOf);
    if (key !== drawnView) {
      drawnView = key;
      for (const [id,pane] of panes) pane.box.hidden = !shown.some(one => one.id === id);
    }
    for (const own of shown) {
      const {id} = own,pane = panes.get(id);
      pane.box.style.order = shown.indexOf(own);
      pane.box.classList.toggle('current',tiled && id === current);
      pane.draw(own,{isStopping:stopping.has(id),fault:faults.get(id),isLost:!!own.isLost,isTaken:taken.has(id)});
    }
  }

  function paint() {
    const all = known(),count = running().length;
    for (const kept of [stopping,faults,taken]) for (const id of kept.keys()) if (!find(id)?.isRunning) kept.delete(id);
    for (const [id,pane] of panes) if (!find(id)) { pane.close(); panes.delete(id); drawnView = undefined; }
    tab.rename(count ? `Terminals ${count}` : 'Terminals');
    if (!tab.isOpen()) return;
    if (!find(current)) current = all[0]?.id;
    bar.hidden = view.hidden = !current;
    empty.hidden = !!current;
    if (!current) return;
    const own = find(current);
    drawNames();
    step.hidden = !own.call;
    stop.hidden = !own.isRunning || !own.canStop;
    stop.disabled = stopping.has(current);
    drawView();
  }
  function tick() {
    if (tab.isOpen()) return void (box.checkVisibility() && paint());
    clock.cancel(ticks);
    ticks = undefined;
    // A closed tab leaves the terminals. The next look gets the history again.
    panes.forEach(pane => pane.close());
    panes.clear();
    drawnView = drawnNames = undefined;
  }
  function choose(id, takesFocus) {
    current = id;
    paint();
    panes.get(id)?.box.scrollIntoView({block:'nearest'});
    if (takesFocus) panes.get(id)?.focus();
  }
  function show() {
    tab.open();
    paint();
    ticks ??= clock.every(tick,TICK);
    panes.get(current)?.focus();
  }
  function showStep() {
    if (!chat.showStep(find(current)?.call)) kit.toast('This step is in an older part of the chat. Scroll up to load it.');
  }
  async function end(id) {
    if (stopping.has(id)) return;
    stopping.add(id);
    faults.delete(id);
    paint();
    // It still stands as stopping after the answer, until the agent tells its end.
    try { await terminals.stop(id); } catch (error) {
      stopping.delete(id);
      faults.set(id,error.message);
    }
    paint();
  }

  return {
    paint,show,
    /** Changes when the row above the message field does. */
    entryKey:() => running().map(nameOf).join('\n'),
    /** The row above the message field. It stands there only while something runs. */
    drawEntry(place) {
      const own = running();
      if (!own.length) return;
      const list = own.map(nameOf).join(', '),row = button('view-row term-call','Open Terminals: ' + list,show);
      row.append(drawing(kit.icon('terminal')),create('span',{textContent:own.length === 1 ? '1 terminal' : own.length + ' terminals'}),
        create('small',{textContent:list}),drawing(kit.goto));
      place.append(row);
    }
  };
};
