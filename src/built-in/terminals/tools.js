// The buttons of one terminal, in its last line.
const {stopWords} = require('./text');

/** act: {showStep(id), stop(id), moveOut(id)}. moveOut is absent in a tab of its own. Returns {nodes, paint(terminal, state)}. */
module.exports = function createTools({kit,act}) {
  let id;
  const make = (title, icon, press) => {
    const node = Object.assign(document.createElement('button'),{type:'button',className:'icon-button',title,innerHTML:icon});
    node.setAttribute('aria-label',title);
    node.addEventListener('click',() => press(id));
    return node;
  };
  const step = make('Show the step that started it',kit.goto,act.showStep),stop = make('Stop this terminal',kit.icon('stop'),act.stop);
  const out = act.moveOut && make('Open in a tab of its own',kit.icon('window'),act.moveOut);
  const nodes = [step,out,stop].filter(Boolean);
  return {
    nodes,
    paint(terminal, {isStopping}) {
      id = terminal.id;
      step.hidden = !terminal.call;
      stop.hidden = !terminal.isRunning || !terminal.canStop;
      stop.disabled = isStopping;
      stop.title = stopWords(terminal);
      stop.setAttribute('aria-label',stop.title);
    }
  };
};
