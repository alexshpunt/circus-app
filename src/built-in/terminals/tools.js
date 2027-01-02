// The buttons of one terminal, in its last line.
const {stopWords} = require('./text');

/** act: {showStep(id), stop(id)}. Returns {nodes, paint(terminal, state)}. Without a terminal paint() hides them. */
module.exports = function createTools({kit,act}) {
  let id;
  const make = (title, icon, press) => {
    const node = Object.assign(document.createElement('button'),{type:'button',className:'icon-button',title,innerHTML:icon,hidden:true});
    node.setAttribute('aria-label',title);
    node.addEventListener('click',() => press(id));
    return node;
  };
  const step = make('Show the step that started it',kit.goto,act.showStep),stop = make('Stop this terminal',kit.icon('stop'),act.stop);
  return {
    nodes:[step,stop],
    paint(terminal, {isStopping} = {}) {
      id = terminal?.id;
      step.hidden = !terminal?.call;
      stop.hidden = !terminal?.isRunning || !terminal.canStop;
      if (!terminal) return;
      stop.disabled = isStopping;
      stop.title = stopWords(terminal);
      stop.setAttribute('aria-label',stop.title);
    }
  };
};
