// One real terminal: the engine draws what the program prints and gives it the keys.
const {WTerm,GhosttyCore} = require('./engine');

/** attach({cols, rows, show}): see chat.terminals. Returns {box, focus(), draw(terminal, canType), close()}. */
module.exports = function createScreen({terminal,attach,look,typed,refused}) {
  const box = document.createElement('div'),host = document.createElement('div'),latest = document.createElement('button');
  box.className = 'term-screen';
  host.setAttribute('aria-label','Terminal ' + terminal.command);
  Object.assign(latest,{type:'button',className:'term-latest',textContent:'Jump to latest',title:'Follow the output again',hidden:true});
  box.append(host,latest);
  let engine,line,canType = false,isClosed = false,wantsFocus = false,isEnded = false;

  function dress(now) {
    box.dataset.colors = now.colors;
    box.style.setProperty('--term-font-family',`${look.familyOf(now)}, var(--mono, monospace)`);
    box.style.setProperty('--term-font-size',now.size + 'px');
    box.style.setProperty('--term-row-height',Math.round(now.size * 1.5) + 'px');
    engine?.fit();
    // The engine reads the colors of the page again.
    engine?.setThemeColors(null);
  }
  const isAtEnd = () => host.scrollHeight - host.scrollTop - host.clientHeight < 24;
  // Only the user stops the following. A new size of the panel or of the letters does not.
  let height = 0,follows = true;
  host.addEventListener('scroll',() => {
    if (host.clientHeight !== height && follows) toEnd();
    else follows = isAtEnd();
    height = host.clientHeight;
    latest.hidden = follows;
  });
  function toEnd() { host.scrollTop = host.scrollHeight; }
  latest.addEventListener('click',() => {
    toEnd();
    engine.focus();
  });
  // The keys belong to the program. The tab takes F6 before it comes here.
  host.addEventListener('keydown',event => event.stopPropagation());

  async function start() {
    const [core] = await Promise.all([GhosttyCore.load({wasmPath:require('./engine-core')}),look.ready()]);
    if (isClosed) return;
    engine = new WTerm(host,{core,autoResize:true,
      onData(data) {
        if (!canType) return refused();
        line.write(data);
        typed();
      },
      onResize(cols, rows) {
        line?.resize(cols,rows);
        if (follows) requestAnimationFrame(toEnd);
      }});
    await engine.init();
    if (isClosed) return engine.destroy();
    engine.fit();
    line = attach({cols:engine.cols,rows:engine.rows,show:text => engine.write(text)});
    if (isEnded) engine.write('\x1b[?25l');
    if (wantsFocus) engine.focus();
  }
  dress(look.get());
  start();
  return {
    box,dress,
    focus() {
      wantsFocus = true;
      engine?.focus();
    },
    draw({isRunning}, mayType) {
      canType = mayType;
      box.classList.toggle('reads-only',!mayType);
      if (!isRunning && !isEnded) engine?.write('\x1b[?25l');
      isEnded = !isRunning;
    },
    close() {
      isClosed = true;
      line?.close();
      engine?.destroy();
      box.remove();
    }
  };
};
