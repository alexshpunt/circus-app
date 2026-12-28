// Tabs with one terminal each. The user places them next to each other as every other tab of the side panel.
// A closed one gives its terminal back to the tab Terminals, and the terminal runs on.
const createTools = require('./tools');
const {nameOf} = require('./text');

/**
 * paneOf(terminal, tools): makes a pane. back(id): the user closed the tab. arrived(): a tab got its terminal late.
 * Returns {has(id), open(id), start(), reopen(id, label), dress(look), paint()}.
 */
module.exports = function createOwnTabs({tabs,work,kit,act,paneOf,changed,back,arrived}) {
  // id: {tab, pane, tools, isWaiting}. Without a pane the tab is closed, or it waits for its terminal.
  const made = new Map();
  /** A tab that the user just closed keeps its pane until the next paint, but it has the terminal no longer. */
  function has(id) {
    const own = made.get(id);
    return !!own?.pane && own.tab.isOpen();
  }
  function draw({pane,tools}, terminal) {
    const state = work.of(terminal.id);
    pane.draw(terminal,state);
    tools.paint(terminal,state);
  }
  function create(id, label) {
    const own = {tab:tabs.create({label,again:() => open(id),state:() => ({id})})},{box} = own.tab;
    // The program has all other keys.
    box.addEventListener('keydown',event => {
      if (event.key !== 'F6' || !own.pane) return;
      event.preventDefault();
      event.stopPropagation();
      const button = own.tools.nodes.find(({hidden}) => !hidden) ?? box;
      if (own.tools.nodes.includes(event.target) || event.target === box) own.pane.focus();
      else button.focus();
    },true);
    return own;
  }
  function fill(own, terminal) {
    own.isWaiting = false;
    own.tools = createTools({kit,act});
    own.pane = paneOf(terminal,own.tools.nodes);
    own.tab.box.classList.add('term-tab');
    own.tab.box.replaceChildren(own.pane.box);
  }
  /** Opens a tab that has no terminal yet. */
  function openWaiting(id, label) {
    const own = create(id,label);
    made.set(id,own);
    own.isWaiting = true;
    own.tab.box.classList.add('term-tab');
    return own;
  }
  /** What stands in the tab until its terminal is there. */
  function say({tab:{box}}, title, text = '', ...more) {
    const empty = Object.assign(document.createElement('div'),{className:'term-empty'});
    empty.append(Object.assign(document.createElement('strong'),{textContent:title}),Object.assign(document.createElement('span'),{textContent:text}),...more);
    empty.setAttribute('role','status');
    box.replaceChildren(empty);
  }
  /** Opens a tab after a restart of Circus. The list has its terminal later, or never if it is gone. */
  function reopen(id, label) {
    const own = openWaiting(id,label);
    say(own,'This terminal is not in the list','It ended, or its agent or its machine did not answer yet.');
    own.tab.open();
    changed();
  }
  /** Starts a terminal of the user in a tab of its own. */
  function start() {
    const id = crypto.randomUUID(),own = openWaiting(id,'Terminal');
    const again = Object.assign(document.createElement('button'),{type:'button',className:'minibtn',textContent:'Try again',title:'Start the terminal again'});
    async function run() {
      say(own,'Starting…');
      own.tab.box.focus();
      try { await work.start(id); } catch (error) {
        // The user closed the tab in the meantime.
        if (!own.tab.isOpen()) return;
        // The user can write a message in the meantime.
        const hadFocus = own.tab.box.contains(document.activeElement);
        say(own,'The terminal did not start',error.message,again);
        if (hadFocus) again.focus();
      }
    }
    again.addEventListener('click',run);
    own.tab.open();
    run();
  }
  function open(id) {
    const terminal = work.find(id);
    if (!terminal) return void kit.toast('This terminal is not in the list any more.');
    if (!made.has(id)) made.set(id,create(id,nameOf(terminal)));
    const own = made.get(id);
    // Closed a moment ago, and nothing was painted since.
    if (own.pane && !own.tab.isOpen()) shut(own);
    if (!own.pane) fill(own,terminal);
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
    has,open,start,reopen,
    dress:look => made.forEach(({pane}) => pane?.dress(look)),
    paint() {
      for (const [id,own] of made) {
        const terminal = work.find(id);
        if (own.isWaiting) {
          if (!own.tab.isOpen()) made.delete(id);
          else if (terminal) {
            const hadFocus = own.tab.box.contains(document.activeElement);
            fill(own,terminal);
            own.tab.rename(nameOf(terminal));
            draw(own,terminal);
            if (hadFocus) own.pane.focus();
            arrived();
          }
          continue;
        }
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
