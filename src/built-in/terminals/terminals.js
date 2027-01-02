// The terminals of the chat: those that the agent runs in the background and those of the user. Each one opens in a tab of its
// own, see tabs.js. The row above the message field and the page of a new tab lead to those without a tab.
const createTabs = require('./tabs');
const createWork = require('./work');
const createTyped = require('./typed');
const {nameOf,factsOf,countText} = require('./text');

const TICK = 1000;
// The colors and other signs of the program in its output.
const CODES = /\x1b(?:\][^\x07\x1b]*(?:\x07|\x1b\\)|\[[\d;?]*[ -/]*[@-~]|[ -/]*[0-~])/g;

/** Returns {paint(), drawEntry(box), entryKey()}. */
module.exports = function createTerminals(circus, look) {
  const {kit,chat} = circus,{clock} = kit,typed = createTyped(circus);
  const work = createWork({terminals:chat.terminals,changed:paint});
  // An older layout has one tab for all terminals, with the one in use as `current`.
  // No state: only the first start after an update has one.
  const nameBefore = 'Terminal';
  const reopen = ({id,current,isOwn}, label) => { if (id ?? current) own.reopen({id:id ?? current,isOwn},id ? label : nameBefore); };
  const tabs = circus.addTabs({name:'Terminal',icon:'terminal',before:'Questions',makesNew:true,open:() => own.begin(),more,reopen,contents,openThing});
  const own = createTabs({tabs,work,kit,typed,look,links:circus.links,act:{
    stop:work.stop,take:work.take,clear:work.clear,changed:paint,
    showStep(id) {
      if (!chat.showStep(work.find(id)?.call)) kit.toast('This step is in an older part of the chat. Scroll up to load it.');
    }
  }});
  let ticks;
  look.watch(now => {
    own.dress(now);
    paint();
  });

  function paint() {
    work.tidy();
    own.paint();
    tabs.update();
    if (own.isUsed()) ticks ??= clock.every(paint,TICK);
    else if (ticks) {
      clock.cancel(ticks);
      ticks = undefined;
    }
  }
  const factsNow = terminal => factsOf(terminal,clock.now());
  const rowOf = (terminal, run) => ({name:nameOf(terminal),key:factsNow(terminal),lead:kit.icon('terminal'),run});
  /** run(open): opens the chosen terminal. */
  const endedRows = run => [
    ...work.ended().map(terminal => rowOf(terminal,() => run(() => own.open(terminal.id)))),
    {sep:true},
    {name:'Clear ended',lead:kit.icon('trash'),run:() => work.clear()}
  ];
  /** More rows for the page of a new tab: what runs and has no tab, and a menu with what ended. */
  function more() {
    const ended = work.ended().filter(({id}) => !own.has(id)).length;
    return [
      ...work.known().filter(({id,isRunning}) => isRunning && !own.has(id))
        .map(terminal => ({name:nameOf(terminal),icon:'terminal',facts:factsNow(terminal),open:() => own.open(terminal.id)})),
      ...ended ? [{name:'Ended terminals',icon:'terminal',facts:String(ended),
        menu:(anchor, take) => kit.menu({anchor,align:'right',items:endedRows(take),onPick:row => row.run()})}] : []
    ];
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
    own.open(id);
    return true;
  }
  return {
    paint,
    /** Changes when the row above the message field does. */
    entryKey:() => work.running().map(nameOf).join('\n'),
    /** The row above the message field. It stands there only while the agent runs something. */
    drawEntry(place) {
      const all = work.running();
      if (!all.length) return;
      const list = all.map(nameOf).join(', '),isOne = all.length === 1;
      const row = Object.assign(document.createElement('button'),{type:'button',className:'view-row term-call',title:isOne ? 'Open ' + list : 'Choose a terminal: ' + list});
      row.innerHTML = kit.icon('terminal') + '<span></span><small></small>' + (isOne ? kit.goto : kit.chevron());
      row.querySelector('span:not(.ico)').textContent = countText(all);
      row.querySelector('small').textContent = list;
      if (!isOne) row.setAttribute('aria-haspopup','menu');
      row.addEventListener('click',() => isOne ? own.open(all[0].id) : kit.menu({anchor:row,onPick:item => item.run(),items:[
        ...work.running().map(terminal => rowOf(terminal,() => own.open(terminal.id))),
        ...work.ended().length ? [{sep:true},...endedRows(open => open())] : []
      ]}));
      place.append(row);
    }
  };
};
