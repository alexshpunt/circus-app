// The tab Terminals: all terminals that the agent has in the background, or one of them with its output.
const createOutput = require('./output');
const {nameOf,factsOf} = require('./text');

const ALL = 'all',TICK = 1000;

function create(tag, properties = {}, ...children) {
  const node = Object.assign(document.createElement(tag),properties);
  node.append(...children);
  return node;
}
const drawing = markup => document.createRange().createContextualFragment(markup);

/** Returns {paint(), drawEntry(box)}. */
module.exports = function createTab(circus) {
  const {kit,chat} = circus,{terminals} = chat,{clock} = kit;
  const tab = circus.addTab({name:'Terminals',icon:'terminal',open:id => show(id ?? ALL)}),{box} = tab;
  // Those that the user stops, and why a stop failed.
  const stopping = new Set(),faults = new Map();
  let current = ALL,ticks;

  const running = () => terminals.list().filter(({isRunning}) => isRunning);
  const button = (className, title, press) => {
    const node = create('button',{type:'button',className,title});
    node.setAttribute('aria-label',title);
    node.addEventListener('click',press);
    return node;
  };
  const all = button('','All terminals',() => show(ALL)),name = create('strong');
  const step = button('icon-button','Show the step that started it',showStep),stop = button('icon-button','Stop this terminal',() => end(current));
  all.textContent = 'All';
  step.append(drawing(kit.goto));
  stop.append(drawing(kit.icon('stop')));
  const facts = create('small'),command = create('code'),program = create('small'),fault = create('div');
  const output = createOutput(terminals.output),list = create('div',{className:'term-list'});
  const about = create('div',{className:'term-about'},command,program,facts,fault),view = create('div',{className:'term-view'},about,output.box);
  box.classList.add('term-tab');
  box.append(create('div',{className:'review-bar'},all,name,step,stop),list,view);
  box.addEventListener('keydown',event => {
    if (event.key !== 'Escape' || current === ALL) return;
    event.stopPropagation();
    const last = current;
    show(ALL);
    rowOf(last)?.focus({preventScroll:true});
  });

  const rowOf = id => [...list.querySelectorAll('.view-row')].find(row => row.dataset.id === id);
  function drawRow(terminal) {
    const row = button('view-row',terminal.command,() => show(terminal.id));
    row.dataset.id = terminal.id;
    if (terminal.exit) row.classList.add('failed');
    row.append(drawing(kit.icon('terminal')),create('span',{textContent:nameOf(terminal)}),create('small'));
    return row;
  }
  function drawFacts(terminal) {
    const row = rowOf(terminal.id),words = factsOf(terminal,clock.now(),stopping.has(terminal.id));
    row.querySelector('small').textContent = words;
    row.setAttribute('aria-label',`${nameOf(terminal)}, ${words}`);
  }
  function drawEmpty() {
    return create('div',{className:'term-empty'},create('strong',{textContent:'Nothing runs in the background'}),
      create('span',{textContent:'A server, a build or a test run that the agent leaves running shows here.'}));
  }
  let drawn;
  function drawList() {
    const known = terminals.list(),rows = JSON.stringify(known.map(terminal => [terminal.id,terminal.isRunning,nameOf(terminal),terminal.exit]));
    // The rows stay while only their times go on. A new row under the pointer would lose the click.
    if (rows !== drawn) {
      drawn = rows;
      const groups = [['Running',known.filter(({isRunning}) => isRunning)],['Ended',known.filter(({isRunning}) => !isRunning)]];
      const next = groups.filter(([,own]) => own.length).flatMap(([title,own]) => [create('strong',{textContent:title}),create('div',{className:'term-rows'},...own.map(drawRow))]);
      const focused = document.activeElement?.closest?.('.term-list .view-row')?.dataset.id;
      list.replaceChildren(...next.length ? next : [drawEmpty()]);
      if (focused) rowOf(focused)?.focus({preventScroll:true});
    }
    known.forEach(drawFacts);
  }
  function drawOne(terminal) {
    const {id,isRunning,canStop} = terminal,isStopping = stopping.has(id);
    name.textContent = name.title = nameOf(terminal);
    command.textContent = terminal.command;
    command.hidden = !terminal.command || terminal.command === nameOf(terminal);
    program.textContent = 'Now: ' + terminal.program;
    // The shell of a command has the command as its last argument, so it is no news.
    program.hidden = !isRunning || !terminal.program || terminal.program.trim().endsWith(terminal.command.trim());
    facts.textContent = factsOf(terminal,clock.now(),isStopping);
    step.hidden = !terminal.call;
    stop.hidden = !isRunning || !canStop;
    stop.disabled = isStopping;
    if (faults.get(id) !== fault.reason) drawFault(id);
    output.show(terminal);
  }
  function drawFault(id) {
    fault.reason = faults.get(id);
    fault.replaceChildren();
    if (!fault.reason) return;
    const again = button('minibtn','Try again',() => end(current));
    again.textContent = 'Try again';
    const own = create('div',{className:'launch-error'},create('strong',{textContent:'The terminal still runs'}),create('span',{textContent:fault.reason}),again);
    own.setAttribute('role','alert');
    fault.append(own);
  }

  function paint() {
    const known = terminals.list(),count = running().length;
    for (const own of [stopping,faults]) for (const id of own.keys()) if (!known.some(one => one.id === id && one.isRunning)) own.delete(id);
    tab.rename(count ? `Terminals ${count}` : 'Terminals');
    if (!tab.isOpen()) return;
    const own = known.find(({id}) => id === current);
    // An agent that sleeps tells nothing about its terminals.
    if (!own) current = ALL;
    all.setAttribute('aria-pressed',!own);
    list.hidden = !!own;
    view.hidden = !own;
    for (const node of [name,step,stop]) node.hidden = !own;
    // A comment belongs to one terminal, or to the list.
    tab.shows(own && {id:own.id,name:nameOf(own)});
    if (own) drawOne(own);
    else {
      // The words of a comment on the list must not stand in the hidden part too.
      name.textContent = '';
      drawList();
    }
  }
  function tick() {
    if (!tab.isOpen()) {
      clock.cancel(ticks);
      ticks = undefined;
      return;
    }
    if (!box.checkVisibility()) return;
    paint();
    const own = terminals.list().find(({id}) => id === current);
    if (own) output.update(own);
  }
  function show(id) {
    current = id;
    tab.open();
    paint();
    ticks ??= clock.every(tick,TICK);
    box.focus({preventScroll:true});
  }
  function showStep() {
    const own = terminals.list().find(({id}) => id === current);
    if (own && !chat.showStep(own.call)) kit.toast('This step is in an older part of the chat. Scroll up to load it.');
  }
  async function end(id) {
    if (stopping.has(id)) return;
    stopping.add(id);
    faults.delete(id);
    // The pressed button goes away. The focus stays in the tab, so that Escape still goes back to the list.
    box.focus({preventScroll:true});
    paint();
    // It still stands as stopping after the answer, until the agent tells its end.
    try { await terminals.stop(id); } catch (error) {
      stopping.delete(id);
      faults.set(id,error.message);
    }
    paint();
  }

  return {
    paint,
    /** Changes when the row above the message field does. */
    entryKey:() => running().map(nameOf).join('\n'),
    /** The row above the message field. It stands there only while something runs. */
    drawEntry(place) {
      const own = running();
      if (!own.length) return;
      const names = own.map(nameOf).join(', '),row = button('view-row term-call','Open Terminals: ' + names,() => show(ALL));
      row.append(drawing(kit.icon('terminal')),create('span',{textContent:own.length === 1 ? '1 terminal' : own.length + ' terminals'}),
        create('small',{textContent:names}),drawing(kit.goto));
      place.append(row);
    }
  };
};
