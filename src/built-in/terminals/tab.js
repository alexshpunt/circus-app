// The tab Terminals: the names of the terminals in one bar with the buttons of the comments, and below it the one in use.
// Those of the agent and of the user stand together.
// A terminal can also stand in a tab of its own, see own-tabs.js. Then it is not here.
const createPane = require('./pane');
const createOwnTabs = require('./own-tabs');
const createNames = require('./names');
const createWork = require('./work');
const createTyped = require('./typed');
const {nameOf,countText} = require('./text');

const TICK = 1000;
// The colors and other signs of the program in its output.
const CODES = /\x1b(?:\][^\x07\x1b]*(?:\x07|\x1b\\)|\[[\d;?]*[ -/]*[@-~]|[ -/]*[0-~])/g;

/** Returns {paint(), show(), drawEntry(box), entryKey()}. */
module.exports = function createTab(circus, look) {
  const typed = createTyped(circus);
  const {kit,chat} = circus,{clock} = kit;
  const work = createWork({terminals:chat.terminals,changed:paint});
  const tabs = circus.addTabs({name:'Terminals',icon:'terminal',before:'Questions',open:showOrStart,reopen,contents,openThing});
  // wanted: the terminal in use before a restart of Circus. Nobody told about it yet.
  let current,ticks,wanted;
  const act = {
    stop:work.stop,take:work.take,clear:work.clear,moveOut,choose,start,
    end(id) { if (work.find(id)?.isOwn) work.stop(id); },
    showStep(id) {
      if (!chat.showStep(work.find(id)?.call)) kit.toast('This step is in an older part of the chat. Scroll up to load it.');
    },
    menuOf(id) {
      const {call,isRunning,canStop} = work.find(id);
      return [
        {name:'Open in a tab of its own',lead:kit.icon('window'),run:() => moveOut(id)},
        ...call ? [{name:'Show the step that started it',lead:`<span class="ico">${kit.goto}</span>`,run:() => act.showStep(id)}] : [],
        {sep:true},
        isRunning ? {name:'Stop',lead:kit.icon('stop'),off:!canStop,run:() => work.stop(id)} : {name:'Clear',lead:kit.icon('trash'),run:() => work.clear([id])}
      ];
    }
  };
  const names = createNames({kit,act}),panes = new Map();
  const tab = tabs.create({again:() => openHere(),bar:names.bar,goTo,state:() => ({current:wanted ?? current})}),{box} = tab;
  const paneOf = (terminal, more) => createPane({terminal,typed,look,kit,act:{...act,...more,changed:paint},attach:options => work.attach(terminal.id,options)});
  const own = createOwnTabs({tabs,work,kit,paneOf:terminal => paneOf(terminal,{moveOut:undefined}),changed:paint,arrived:watch,back:id => { current = id; }});

  const here = () => work.known().filter(({id}) => !own.has(id));
  const make = (className, properties = {}) => Object.assign(document.createElement('div'),{className},properties);
  const view = make('term-view'),empty = make('term-empty',{innerHTML:'<strong></strong><span></span>'});
  box.classList.add('term-tab');
  box.append(view,empty);
  // The program has all other keys. F6 goes to the names and back, and Shift+F6 to the buttons of the terminal.
  for (const part of [names.bar,box]) part.addEventListener('keydown',event => {
    if (event.key !== 'F6') return;
    event.preventDefault();
    event.stopPropagation();
    const pane = panes.get(current);
    if (event.shiftKey) pane?.focusTools();
    else if (names.bar.contains(event.target) || pane?.hasTool(event.target)) pane?.focus();
    else names.focus();
  },true);
  // A name goes to any place of the side panel, as a tab does.
  tabs.takeOut({area:names.names,selector:'.tab',nameOf:({dataset}) => nameOf(work.find(dataset.id)),open:({dataset}) => moveOut(dataset.id)});
  look.watch(now => {
    panes.forEach(pane => pane.dress(now));
    own.dress(now);
    paint();
  });

  function paint() {
    work.tidy();
    own.paint();
    const list = here(),count = list.filter(({isRunning}) => isRunning).length;
    for (const [id,pane] of panes) if (!list.some(one => one.id === id)) { pane.close(); panes.delete(id); }
    tab.rename(count ? `Terminals ${count}` : 'Terminals');
    if (!tab.isOpen()) return;
    if (list.some(({id}) => id === wanted)) {
      current = wanted;
      wanted = undefined;
    }
    if (!list.some(({id}) => id === current)) current = list[0]?.id;
    view.hidden = !current;
    empty.hidden = !!current;
    names.draw(list,current,work.isStarting());
    if (!current) {
      tab.shows();
      const isOut = work.known().length > 0;
      empty.firstChild.textContent = work.isStarting() ? 'Starting…' : isOut ? 'Each terminal has a tab of its own' : 'No terminal runs';
      empty.lastChild.textContent = work.isStarting() ? '' : isOut ? 'Close such a tab, and its terminal comes back here. It runs on.'
        : 'What the agent leaves running shows here, such as a server or a build. The plus starts a terminal of your own.';
      return;
    }
    const terminal = work.find(current),state = work.of(current);
    if (!panes.has(current)) {
      panes.set(current,paneOf(terminal));
      view.append(panes.get(current).box);
    }
    for (const [id,pane] of panes) pane.box.hidden = id !== current;
    // A comment belongs to its terminal.
    tab.shows({id:current,name:nameOf(terminal)});
    panes.get(current).draw(terminal,state);
  }
  function tick() {
    if (!tab.isOpen() && panes.size) {
      // A closed tab leaves the terminals. The next look gets the history again.
      panes.forEach(pane => pane.close());
      panes.clear();
    }
    paint();
    if (tab.isOpen() || work.known().some(({id}) => own.has(id))) return;
    clock.cancel(ticks);
    ticks = undefined;
  }
  function watch() { ticks ??= clock.every(tick,TICK); }
  function choose(id, takesFocus) {
    current = id;
    wanted = undefined;
    paint();
    if (takesFocus) panes.get(id)?.focus();
  }
  /** Each press starts one more terminal of the user. */
  async function start() {
    const id = crypto.randomUUID();
    // The user can write a message in the meantime. The plus itself is off then, so the page has the focus.
    const isElsewhere = () => document.activeElement !== document.body && ![box,names.bar].some(part => part.contains(document.activeElement));
    try { await work.start(id); } catch (error) {
      if (!isElsewhere()) names.focus();
      return kit.toast('The terminal did not start: ' + error.message);
    }
    choose(id,!isElsewhere());
  }
  function moveOut(id) {
    own.open(id);
    watch();
    // Without a terminal that runs the tab only takes space. It goes after the drag has placed the new one.
    setTimeout(() => { if (!here().some(({isRunning}) => isRunning)) tab.close(); });
  }
  function openHere() {
    tab.open();
    paint();
    watch();
  }
  /** state: that of the tab Terminals or of a tab with one terminal, from before a restart of Circus. */
  function reopen({id,current:last}, label) {
    if (id) return own.reopen(id,label);
    wanted = last;
    openHere();
  }
  function showHere() {
    openHere();
    panes.get(current)?.focus();
  }
  /** The row of a new tab. With nothing to show it starts a terminal of the user, so that one press is enough. */
  function showOrStart() {
    showHere();
    if (here().length || work.isStarting()) return;
    box.focus();
    start();
  }
  /** The user goes to a comment on this terminal. */
  function goTo(id) {
    if (own.has(id)) own.open(id);
    else if (work.find(id)) choose(id);
  }
  /** For the search of the side panel. */
  function contents() {
    return work.known().map(terminal => ({name:nameOf(terminal),note:terminal.command === nameOf(terminal) ? '' : terminal.command,icon:'terminal',
      lines:async () => (await chat.terminals.output(terminal.id)).replace(CODES,'').split(/\r?\n/).filter(line => line.trim()),
      open:() => openThing(terminal.id)}));
  }
  /** Returns whether the terminal is there. */
  function openThing(id) {
    if (!work.find(id)) return false;
    if (own.has(id)) own.open(id);
    else {
      openHere();
      choose(id,true);
    }
    return true;
  }
  function show() {
    // A tab that the user just closed gives its terminal back first.
    paint();
    const out = work.running().find(({id}) => own.has(id));
    if (out && !here().some(({isRunning}) => isRunning)) own.open(out.id);
    else showHere();
  }

  return {
    paint,show,
    /** Changes when the row above the message field does. */
    entryKey:() => work.running().map(nameOf).join('\n'),
    /** The row above the message field. It stands there only while something runs. */
    drawEntry(place) {
      const all = work.running();
      if (!all.length) return;
      const list = all.map(nameOf).join(', '),row = Object.assign(document.createElement('button'),{type:'button',className:'view-row term-call',title:'Open Terminals: ' + list});
      row.innerHTML = kit.icon('terminal') + '<span></span><small></small>' + kit.goto;
      row.querySelector('span:not(.ico)').textContent = countText(all);
      row.querySelector('small').textContent = list;
      row.addEventListener('click',show);
      place.append(row);
    }
  };
};
