// A terminal with its line below: where it runs and how long, what stands in the way, and its buttons.
const createScreen = require('./screen');
const createTools = require('./tools');
const {factsOf,hasFailed,stopWords} = require('./text');

/** typed: see typed.js. act: also that of tools.js. Returns {box, focus(), focusTools(), hasTool(node), draw(terminal, state), dress(look), close()}. state: {isStopping, fault, isLost, isTaken}. */
module.exports = function createPane({terminal,attach,typed,look,kit,act}) {
  const make = (tag, properties) => Object.assign(document.createElement(tag),properties);
  const box = make('section',{className:'term-pane'}),foot = make('footer',{className:'term-foot'});
  const words = make('span'),action = make('button',{type:'button',className:'minibtn'});
  words.setAttribute('role','status');
  const tools = createTools({kit,act});
  let run;
  const screen = createScreen({terminal,attach,look,searchable:kit.searchable,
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
  action.addEventListener('click',() => run());
  foot.append(words,action,...tools.nodes);
  box.append(screen.box,foot);

  function offer(name, title, does) {
    action.hidden = !name;
    if (!name) return;
    if (action.textContent !== name) action.textContent = name;
    action.title = title;
    run = does;
  }
  return {
    box,focus:screen.focus,dress:screen.dress,
    /** Goes to the first button that works. Returns false without one. */
    focusTools() {
      const button = [...foot.querySelectorAll('button')].find(({hidden,disabled}) => !hidden && !disabled);
      button?.focus();
      return !!button;
    },
    hasTool:node => foot.contains(node),
    close() {
      screen.close();
      box.remove();
    },
    draw(own, state) {
      const {isStopping,fault,isLost,isTaken} = state;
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
      foot.classList.toggle('failed',!!fault || isLost && own.isRunning || hasFailed(own) || !!own.isOwn && !own.isRunning);
      if (fault && !isLost) offer('Try again',own.isRunning ? stopWords(own) : 'Take it off the list, with its output',() => act.stop(own.id));
      else if (!own.isRunning) offer('Clear','Take it off the list, with its output',() => act.clear([own.id]));
      else if (takes && own.isRunning && !own.readOnly && !isLost)
        offer(isTaken ? 'Hand back' : 'Take over',isTaken ? 'The agent types again' : 'Type in the place of the agent',() => { act.take(own.id,!isTaken); screen.focus(); });
      else offer();
    }
  };
};
