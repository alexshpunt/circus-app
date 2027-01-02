// The tabs of the terminals, one for each. The user places them as every other tab of the side panel.
// To close the tab of a terminal of the user ends it. The agent still needs its own ones, so there only the tab goes.
const createPane = require('./pane');
const {nameOf} = require('./text');

/** typed, look, links: see pane.js. act: that of the panes. Returns {has(id), open(id), begin(), reopen(state, label), paint(), dress(look), isUsed()}. */
module.exports = function createTerminalTabs({tabs,work,kit,typed,look,links,act}) {
  // id: {tab, pane, name, isOwn, isStarting, wasThere}. A closed tab stays here while its terminal is in the list.
  const made = new Map();
  const has = id => !!made.get(id)?.tab.isKept();

  function create(id, name, isOwn) {
    const pane = createPane({typed,look,links,kit,act,attach:options => work.attach(id,options)}),own = {pane,name,isOwn};
    own.tab = tabs.create({label:name,thing:{id,name},bar:pane.foot,before:pane.before,isBarBelow:true,
      again:() => open(id),goTo:() => open(id),state:() => ({id,isOwn:own.isOwn}),focus:pane.focus,
      ends:() => own.isOwn,
      closed() {
        pane.rest();
        if (own.isOwn && !own.isStarting) end(id);
      }});
    const {box} = own.tab;
    box.classList.add('term-tab');
    box.append(pane.box);
    // The program has all other keys. F6 goes to the buttons and back.
    for (const part of [box,pane.foot]) part.addEventListener('keydown',event => {
      if (event.key !== 'F6') return;
      event.preventDefault();
      event.stopPropagation();
      if (part === pane.foot || event.target === box) pane.focus();
      else if (!pane.focusTools()) box.focus();
    },true);
    made.set(id,own);
    return own;
  }
  async function end(id) {
    const terminal = work.find(id);
    if (!terminal) return;
    await work.stop(id);
    const {fault} = work.of(id);
    if (fault) kit.toast(`${nameOf(terminal)} did not end: ${fault}`);
  }
  function open(id) {
    const terminal = work.find(id);
    // No state: a closed tab comes back at once, and its terminal has to go in the meantime.
    if (!terminal) return void kit.toast('This terminal is not in the list any more.');
    const own = made.get(id) ?? create(id,nameOf(terminal),!!terminal.isOwn);
    own.tab.open();
    act.changed();
    own.pane.focus();
  }
  async function start(id) {
    const own = made.get(id);
    own.isStarting = true;
    own.pane.say({title:'Starting…'});
    try {
      await work.start(id);
    } catch (error) {
      if (!own.tab.isKept()) return void made.delete(id);
      const hadFocus = own.tab.box.contains(document.activeElement);
      own.pane.say({title:'The terminal did not start',text:error.message,action:{name:'Try again',title:'Start the terminal again',run:() => restart(id)}});
      if (hadFocus) own.pane.focus();
      return;
    } finally {
      own.isStarting = false;
    }
    // The user closed the tab in the meantime.
    if (!own.tab.isKept()) end(id);
  }
  function restart(id) {
    // The button goes, and the focus waits in the tab for the terminal.
    made.get(id).tab.box.focus();
    start(id);
  }
  /** Starts a terminal of the user. Its tab is there at once. */
  function begin() {
    const id = crypto.randomUUID(),{tab} = create(id,'Terminal',true);
    tab.open();
    tab.box.focus();
    start(id);
    act.changed();
  }
  /** Opens a tab after a restart of Circus. The list has its terminal later, or never if it is gone. */
  function reopen({id,isOwn}, label) {
    const own = made.get(id) ?? create(id,label,!!isOwn);
    own.pane.say({title:'This terminal is not in the list',text:'It ended, or its agent or its machine did not answer yet.',
      action:isOwn && {name:'Start again',title:'Start a new terminal in this tab',run:() => restart(id)}});
    own.tab.open();
    act.changed();
  }
  function paintOne(id, own) {
    const {tab,pane} = own,terminal = work.find(id);
    if (!terminal) {
      if (!own.wasThere) return;
      made.delete(id);
      if (!tab.isKept()) return;
      // Somebody who works in another place keeps the cursor there.
      if ([tab.box,pane.foot].some(part => part.contains(document.activeElement))) tab.close();
      else tab.remove();
      return pane.rest();
    }
    const name = nameOf(terminal),isOwn = !!terminal.isOwn;
    own.wasThere = true;
    if (name !== own.name || isOwn !== own.isOwn) {
      Object.assign(own,{name,isOwn});
      tab.shows({id,name});
      tab.rename(name);
    }
    if (!tab.isOpen()) return pane.rest();
    const waits = tab.box.contains(document.activeElement) && !pane.box.querySelector('.term-screen');
    pane.draw(terminal,work.of(id));
    if (waits) pane.focus();
  }
  return {
    has,open,begin,reopen,
    isUsed:() => [...made.values()].some(({tab}) => tab.isKept()),
    dress:now => made.forEach(({pane}) => pane.dress(now)),
    paint() {
      for (const [id,own] of [...made]) paintOne(id,own);
    }
  };
};
