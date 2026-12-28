// The output of one terminal. It follows the end until the user scrolls up. The user only reads it.
const NEAR = 24;

/** read(id): resolves with the text. Returns {box, show(terminal), update(terminal)}. */
module.exports = function createOutput(read) {
  const box = document.createElement('div'),log = document.createElement('pre'),note = document.createElement('small'),latest = document.createElement('button');
  box.className = 'term-output';
  log.className = 'term-log';
  log.tabIndex = 0;
  log.setAttribute('aria-label','Output');
  note.setAttribute('role','status');
  Object.assign(latest,{type:'button',className:'minibtn',textContent:'Jump to latest',title:'Follow the output again',hidden:true});
  box.append(log,note,latest);
  let current,text,isReading = false,isWhole = false,follows = true;

  const atEnd = () => log.scrollHeight - log.scrollTop - log.clientHeight < NEAR;
  // An update would take the selection away.
  const isSelected = () => !getSelection().isCollapsed && log.contains(getSelection().anchorNode);
  function toEnd() {
    log.scrollTop = log.scrollHeight;
    follows = true;
    latest.hidden = true;
  }
  log.addEventListener('scroll',() => {
    follows = atEnd();
    latest.hidden = follows;
  });
  latest.addEventListener('click',() => {
    toEnd();
    log.focus({preventScroll:true});
  });

  function say(words) {
    if (note.textContent === words && note.hidden === !words) return;
    note.textContent = words;
    note.hidden = !words;
  }
  function paint(next) {
    if (next === text || isSelected()) return false;
    text = next;
    log.textContent = next;
    if (follows) toEnd();
    return true;
  }
  /** Reads the output while the terminal runs, and once more after its end. An ended terminal can start again. */
  async function update(terminal) {
    if (terminal.id !== current || isReading || isWhole && !terminal.isRunning) return;
    isReading = true;
    try {
      const next = await read(terminal.id);
      if (terminal.id !== current) return;
      paint(next);
      say(next.trim() ? '' : terminal.isRunning ? 'No output yet' : 'It printed nothing');
      isWhole = !terminal.isRunning && text === next;
    } catch (error) {
      // What came before stays. The next try is a second later.
      if (terminal.id === current) say('The output does not come: ' + error.message);
    } finally {
      // Another terminal has a read of its own.
      if (terminal.id === current) isReading = false;
    }
  }
  return {
    box,update,
    show(terminal) {
      if (terminal.id === current) return;
      current = terminal.id;
      text = undefined;
      isReading = isWhole = false;
      follows = latest.hidden = true;
      log.textContent = '';
      say('Reading the output…');
      update(terminal);
    }
  };
};
