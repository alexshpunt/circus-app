// The terminals that the chat shows, over the connection of the page to an agent host.
const RETRY = 1000,ALIVE = 30000,CREDIT = 64 * 1024; // ms, ms and bytes
// How the core tells that the program ended or that nobody has the terminal any more.
const FINAL = ['exited','killed','gone'];

/**
 * Shows a terminal of an agent or of the user. link: the connection to the host that has it, see link.js. screen:
 *   cols, rows          its size
 *   clear()             the whole screen with its history comes again
 *   show(bytes)         the program printed this
 *   size({cols, rows})  the terminal has another size now
 *   lost(isLost)        the connection broke or is back
 *   ended(reason)       nothing comes any more: the program 'exited' or was 'killed', or the terminal is 'gone'
 * isRunning(): the list of the chat says that the terminal runs.
 * Returns {write(text, isAutomatic), resize(cols, rows), focus(isFocused), close()}. isAutomatic: an answer of the screen to
 * the program, and not the hand of the user. focus(): the screen has the focus now or lost it.
 */
module.exports = function attach(link, terminal, {cols,rows,clear,show,size,lost,ended}, isRunning) {
  let id,isNew,isResized,isFocused = false,isLost = false,consumed = 0,retry;
  const tell = (does, more) => { if (id) link.terminal({does,id,...more}); };
  function leave() {
    link.leaveTerminal(id);
    id = undefined;
  }
  function start() {
    id = crypto.randomUUID();
    isNew = true;
    isResized = false;
    consumed = 0;
    link.watchTerminal(id,take);
    tell('attach',{terminal,cols,rows});
  }
  function setLost(next) {
    if (isLost === next) return;
    isLost = next;
    lost(isLost);
  }
  function end({reason}) {
    leave();
    // A host that started again does not know its terminals yet.
    if (FINAL.includes(reason) && !(reason === 'gone' && isRunning())) {
      stopAsking();
      setLost(false);
      return ended(reason);
    }
    setLost(true);
    retry = setTimeout(start,RETRY);
  }
  function take(news) {
    if (news.end) return end(news.end);
    if (isNew) {
      isNew = false;
      setLost(false);
      clear();
      if (isResized) tell('resize',{cols,rows});
      // The core takes each new window as one that nobody looks at.
      if (isFocused) tell('focus',{isFocused});
    }
    if (news.size) return size(news.size);
    const bytes = Uint8Array.from(atob(news.data),character => character.charCodeAt(0));
    show(bytes);
    // The core sends no more before the page has taken what it got.
    consumed += bytes.length;
    if (consumed < CREDIT) return;
    tell('consumed',{bytes:consumed});
    consumed = 0;
  }
  const isThere = () => tell('alive'),alive = setInterval(isThere,ALIVE);
  // A watcher that started again tells the page about the agents, but does not know the terminal.
  const unwatch = link.watch(isThere);
  function stopAsking() {
    clearInterval(alive);
    unwatch();
  }
  start();
  return {
    // What the user types without a connection would come at a time that nobody expects.
    write(data, isAutomatic = false) { if (!isNew) tell('type',{data,isAutomatic}); },
    resize(...next) {
      [cols,rows] = next;
      // Before the first answer the terminal cannot take another size yet.
      if (isNew) isResized = true;
      else tell('resize',{cols,rows});
    },
    focus(next) {
      if (isFocused === next) return;
      isFocused = next;
      if (!isNew) tell('focus',{isFocused});
    },
    close() {
      stopAsking();
      clearTimeout(retry);
      tell('detach');
      leave();
    }
  };
};
