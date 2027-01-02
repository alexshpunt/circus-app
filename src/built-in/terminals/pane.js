// What a tab with one terminal shows: its screen, or a text while there is none. Its last line is the bar of the tab: where the
// terminal runs and how long, what stands in the way, and its buttons. The comments put theirs next to them.
const createScreen = require('./screen');
const createTools = require('./tools');
const {factsOf,hasFailed,stopWords} = require('./text');

/**
 * attach(options): see work.js, for this terminal. typed: see typed.js. act: {changed(), stop(id), take(id, on), clear(ids)}, also that of tools.js.
 * Returns {box, foot, before: the button of foot after those of the comments, focus(), focusTools(), draw(terminal, state), say({title, text, action}), dress(look), rest()}.
 * links: see circus.links.
 * state: {isStopping, fault, isLost, isTaken}. action: {name, run}. rest(): nobody looks, so the screen goes until the next draw().
 */
module.exports = function createPane({attach,typed,look,links,kit,act}) {
  const make = (tag, properties) => Object.assign(document.createElement(tag),properties);
  const box = make('section',{className:'term-pane'}),foot = make('footer',{className:'term-foot'});
  const words = make('span'),action = make('button',{type:'button',className:'term-action',hidden:true});
  words.setAttribute('role','status');
  const tools = createTools({kit,act});
  let screen,run;
  action.addEventListener('click',() => run());
  foot.append(words,action,...tools.nodes);

  /** No word about it: in a terminal this happens with each selection. */
  const copy = text => navigator.clipboard.writeText(text).catch(() => kit.toast('Could not copy: the clipboard is blocked here'));

  function open(terminal) {
    screen = createScreen({terminal,attach,look,links,copy,searchable:kit.searchable,
      typed() {
        // The agent does not hear of the terminals of the user.
        if (terminal.isOwn || typed.has(terminal.id)) return;
        typed.add(terminal);
        act.changed();
      },
      refused() {
        foot.classList.remove('refused');
        void foot.offsetWidth;
        foot.classList.add('refused');
      }});
    box.replaceChildren(screen.box);
  }
  function rest() {
    screen?.close();
    screen = undefined;
    box.replaceChildren();
  }
  function offer(name, title, does) {
    action.hidden = !name;
    if (!name) return;
    if (action.textContent !== name) action.textContent = name;
    action.title = title;
    run = does;
  }
  return {
    box,foot,before:tools.nodes[0],rest,
    dress:now => screen?.dress(now),
    focus() {
      if (screen) screen.focus();
      else (box.querySelector('button') ?? box.closest('[tabindex]'))?.focus();
    },
    /** Goes to the first button that works. Returns false without one. */
    focusTools() {
      const button = [...foot.querySelectorAll('button')].find(one => !one.disabled && one.checkVisibility());
      button?.focus();
      return !!button;
    },
    say({title,text = '',action:own}) {
      rest();
      const empty = make('div',{className:'term-empty'});
      empty.append(make('strong',{textContent:title}),make('span',{textContent:text}));
      if (own) {
        const button = make('button',{type:'button',className:'minibtn',textContent:own.name,title:own.title});
        button.addEventListener('click',own.run);
        empty.append(button);
      }
      box.replaceChildren(empty);
      words.textContent = words.title = '';
      foot.classList.remove('failed','has-fault');
      offer();
      tools.paint();
    },
    draw(own, state) {
      const {isStopping,fault,isLost,isTaken} = state;
      if (!screen) open(own);
      tools.paint(own,state);
      const takes = look.get().typing === 'take' && !own.isOwn,canType = own.isRunning && !own.readOnly && !isLost && (!takes || isTaken);
      screen.draw(own,canType);
      const facts = factsOf(own,kit.clock.now(),isStopping);
      const notes = !own.isRunning ? fault ? 'Not cleared: ' + fault : facts
        : isLost ? 'No connection. Trying again…'
        : fault ? 'Not stopped: ' + fault
        : own.readOnly && !own.kind ? 'Read only · ' + facts
        : typed.has(own.id) && !isStopping ? 'You typed here, the agent will know' : facts;
      if (words.textContent !== notes) words.textContent = words.title = notes;
      foot.classList.toggle('has-fault',!!fault);
      foot.classList.toggle('failed',!!fault || isLost && own.isRunning || hasFailed(own) || !!own.isOwn && !own.isRunning);
      if (fault && !isLost) offer('Try again',own.isRunning ? stopWords(own) : 'Take it off the list, with its output',() => act.stop(own.id));
      else if (!own.isRunning) offer('Clear','Take it off the list, with its output',() => act.clear([own.id]));
      else if (takes && own.isRunning && !own.readOnly && !isLost)
        offer(isTaken ? 'Hand back' : 'Take over',isTaken ? 'The agent types again' : 'Type in the place of the agent',() => { act.take(own.id,!isTaken); screen.focus(); });
      else offer();
    }
  };
};
