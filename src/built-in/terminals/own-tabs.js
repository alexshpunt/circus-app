// Tabs with one terminal each. The user places them next to each other as every other tab of the side panel.
// A closed one gives its terminal back to the tab Terminals, and the terminal runs on.
const createTools = require('./tools');
const {nameOf} = require('./text');

/** paneOf(terminal, tools): makes a pane. back(id): the user closed the tab. Returns {has(id), open(id), dress(look), paint()}. */
module.exports = function createOwnTabs({tabs,work,kit,act,paneOf,changed,back}) {
  // id: {tab, pane, tools}. Without a pane the tab is closed.
  const made = new Map(),has = id => !!made.get(id)?.pane;
  function draw({pane,tools}, terminal) {
    const state = work.of(terminal.id);
    pane.draw(terminal,state);
    tools.paint(terminal,state);
  }
  function create(id, terminal) {
    const own = {tab:tabs.create({label:nameOf(terminal),again:() => open(id)})},{box} = own.tab;
    // The program has all other keys.
    box.addEventListener('keydown',event => {
      if (event.key !== 'F6') return;
      event.preventDefault();
      event.stopPropagation();
      const button = own.tools.nodes.find(({hidden}) => !hidden) ?? box;
      if (own.tools.nodes.includes(event.target) || event.target === box) own.pane.focus();
      else button.focus();
    },true);
    return own;
  }
  function open(id) {
    const terminal = work.find(id);
    if (!terminal) return void kit.toast('This terminal is not in the list any more.');
    if (!made.has(id)) made.set(id,create(id,terminal));
    const own = made.get(id);
    if (!own.pane) {
      own.tools = createTools({kit,act});
      own.pane = paneOf(terminal,own.tools.nodes);
      own.tab.box.classList.add('term-tab');
      own.tab.box.replaceChildren(own.pane.box);
    }
    own.tab.open();
    draw(own,terminal);
    own.pane.focus();
    changed();
    return own.tab;
  }
  function shut(own) {
    own.pane.close();
    own.pane = undefined;
  }
  return {
    has,open,
    dress:look => made.forEach(({pane}) => pane?.dress(look)),
    paint() {
      for (const [id,own] of made) {
        const terminal = work.find(id);
        const isClosed = own.pane && !own.tab.isOpen();
        if (own.pane && (!terminal || isClosed)) shut(own);
        if (terminal && isClosed) back(id);
        if (!terminal) {
          own.tab.close();
          made.delete(id);
        } else if (own.pane) draw(own,terminal);
      }
    }
  };
};
