// One real terminal: the engine draws what the program prints and gives it the keys. Its first line is the command.
// The line does not scroll and is not a part of the output, so a full-screen program keeps the whole screen below it.
const {nameOf} = require('./text');
const {WTerm,GhosttyCore} = require('./engine');
const followLinks = require('./links');
const onSelected = require('./selected');

// What the engine tells the program by itself: answers to its questions.
// A string has more after its first letter: Alt+Shift+P alone is a key.
const AUTOMATIC = /^\x1b(?:[\]P_].|\[(?:[?>=].*|[\d;]*[nt])$)/;
// Circus Core tells the program about the focus. It knows all windows that show the terminal.
const FOCUS = /^\x1b\[[IO]$/;
// The mouse moved or its wheel turned. The program gets it, but the user changed nothing.
const MOTION = /^\x1b\[<(?:3[2-9]|[4-9]\d|\d{3,});/;
const NEW_SCREEN = '\x1bc\x1b[3J',HIDE_CURSOR = '\x1b[?25l';

/** attach(screen): see chat.terminals. links: see circus.links. copy(text): into the clipboard. Returns {box, focus(), draw(terminal, canType), close()}. */
module.exports = function createScreen({terminal,attach,look,links,copy,typed,refused,searchable}) {
  const box = document.createElement('div'),stage = document.createElement('div'),host = document.createElement('div'),latest = document.createElement('button');
  const command = document.createElement('div');
  // Takes the text that the user types before the engine is there.
  const early = document.createElement('textarea');
  box.className = 'term-screen';
  host.setAttribute('aria-label',terminal.isOwn ? terminal.name : terminal.kind ? nameOf(terminal) : 'Terminal ' + terminal.command);
  Object.assign(latest,{type:'button',className:'term-latest',textContent:'Jump to latest',title:'Follow the output again',hidden:true});
  stage.className = 'term-stage';
  Object.assign(early,{className:'term-early',spellcheck:false,ariaLabel:host.ariaLabel});
  stage.append(host,latest,early);
  command.className = 'term-command';
  box.append(command,stage);
  // isPrinting: the engine draws output now. isTold: the size comes from the terminal and not from the panel.
  let isPrinting = false,isTold = false;
  let engine,line,followed,canType = false,isClosed = false,wantsFocus = false,isEnded = false,isBlank = true,isReady = false;
  const life = new AbortController();

  function dress(now) {
    const {family,size,row,space} = look.fontOf(now);
    for (const [name,value] of Object.entries({'font-family':family,'font-size':size,'row-height':row,'line-height':row,'letter-space':space})) box.style.setProperty('--term-' + name,value);
    // The engine keeps the first height of a row on its own element.
    host.style.setProperty('--term-row-height',row);
    engine?.fit();
    // The engine reads the colors of the page again.
    engine?.setThemeColors(null);
  }
  const isAtEnd = () => host.scrollHeight - host.scrollTop - host.clientHeight < 24;
  // Only the hand of the user stops the following. New output, a new size of the panel or of the letters does not.
  let follows = true,touched = -Infinity,isHeld = false;
  for (const name of ['wheel','touchmove','keydown']) host.addEventListener(name,() => { touched = performance.now(); },{capture:true,passive:true});
  host.addEventListener('pointerdown',() => { isHeld = true; });
  for (const name of ['pointerup','pointercancel']) window.addEventListener(name,() => { isHeld = false; },{signal:life.signal});
  host.addEventListener('scroll',() => {
    if (isHeld || performance.now() - touched < 300) follows = isAtEnd();
    else if (follows) toEnd();
    latest.hidden = follows;
  });
  function toEnd() { host.scrollTop = host.scrollHeight; }
  latest.addEventListener('click',() => {
    follows = true;
    toEnd();
    engine.focus();
  });
  // The keys belong to the program. Each tab takes F6 before it comes here, so that the keyboard can leave.
  for (const part of [host,early]) part.addEventListener('keydown',event => event.stopPropagation());

  function print(output) {
    isBlank = false;
    isPrinting = true;
    engine.write(output);
    isPrinting = false;
    followed?.refresh();
  }
  async function start() {
    const [core] = await Promise.all([GhosttyCore.load({wasmPath:require('./engine-core')}),look.ready()]);
    if (isClosed) return;
    engine = new WTerm(host,{core,autoResize:true,
      onData(data) {
        if (FOCUS.test(data)) return;
        if (isPrinting || AUTOMATIC.test(data)) return line?.write(data,true);
        const isMotion = MOTION.test(data);
        if (canType) line.write(data);
        if (isMotion) return;
        if (canType) typed();
        else refused();
      },
      // A program puts something into the clipboard, such as an editor on another machine.
      onClipboardWrite:copy,
      onResize(cols, rows) {
        if (!isTold) line?.resize(cols,rows);
        if (follows) requestAnimationFrame(toEnd);
      }});
    await engine.init();
    if (isClosed) return engine.destroy();
    engine.fit();
    followed = followLinks({stage,host,engine,links,terminal:() => terminal,signal:life.signal});
    onSelected({host,engine,run:copy,signal:life.signal});
    line = attach({cols:engine.cols,rows:engine.rows,
      clear:() => print(NEW_SCREEN),show:print,
      ended(reason) {
        if (reason === 'gone' && isBlank) print('\x1b[2mThe output is gone.\x1b[22m');
        // The screen with the history came after the end and has the cursor again.
        engine.write(HIDE_CURSOR);
      },
      size({cols,rows}) {
        // Another window has the terminal too. The last one that used it decides on the size.
        if (cols === engine.cols && rows === engine.rows) return;
        isTold = true;
        engine.resize(cols,rows);
        isTold = false;
      }});
    host.addEventListener('focusin',() => {
      engine.fit();
      line.focus(true);
    });
    // Also when the user goes to another window.
    host.addEventListener('focusout',({relatedTarget}) => line.focus(host.contains(relatedTarget)));
    if (isEnded) engine.write(HIDE_CURSOR);
    isReady = true;
    // The user can be in another place by now, such as the field of a search.
    if (wantsFocus && (document.activeElement === document.body || box.contains(document.activeElement))) engine.focus();
    takeEarly();
  }
  function takeEarly() {
    const text = early.value.replaceAll('\n','\r');
    early.remove();
    if (!text) return;
    if (!canType) return refused();
    line.write(text);
    typed();
  }
  // The engine keeps all lines and draws those near the screen. The scrolled ones count from the newest.
  function lines() {
    if (!isReady) return [];
    const {bridge} = engine,past = bridge.getScrollbackCount(),texts = [];
    const read = (length, cell) => Array.from({length},(_, at) => cell(at)).map(({char,width}) => width === 0 ? '' : String.fromCodePoint(char || 32)).join('').trimEnd();
    for (let row = past - 1; row >= 0; row--) texts.push(read(bridge.getScrollbackLineLen(row),at => bridge.getScrollbackCell(row,at)));
    for (let row = 0; row < engine.rows; row++) texts.push(read(engine.cols,at => bridge.getCell(row,at)));
    return texts;
  }
  async function showLine(line, stays) {
    const height = parseFloat(getComputedStyle(host.querySelector('.term-row')).height);
    // The rows begin below the edge of the host.
    const top = parseFloat(getComputedStyle(host).paddingTop) + line * height;
    if (!stays) {
      follows = false;
      if (top < host.scrollTop || top + height > host.scrollTop + host.clientHeight) host.scrollTop = Math.max(0,top - host.clientHeight / 2);
      latest.hidden = isAtEnd();
    }
    // The engine draws the new part with the next frame.
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    const at = host.getBoundingClientRect().top - host.scrollTop + top + height / 2;
    return [...host.querySelectorAll('.term-row')].find(row => {
      const box = row.getBoundingClientRect();
      return box.top <= at && box.bottom > at;
    });
  }
  searchable(stage,{lines,show:showLine});
  dress(look.get());
  start();
  return {
    box,dress,
    focus() {
      wantsFocus = true;
      if (isReady) engine.focus();
      else early.focus({preventScroll:true});
    },
    draw(now, mayType) {
      terminal = now;
      const {isRunning,command:text} = now;
      command.hidden = !text;
      if (command.textContent !== text) command.textContent = text;
      canType = mayType;
      box.classList.toggle('reads-only',!mayType);
      if (!isRunning && !isEnded) engine?.write(HIDE_CURSOR);
      isEnded = !isRunning;
    },
    close() {
      isClosed = true;
      life.abort();
      line?.close();
      engine?.destroy();
      box.remove();
    }
  };
};
