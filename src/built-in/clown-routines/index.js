// The chat of a clown: the tab Routines, what the clown sees, and a row for each result that a routine told. Other chats
// have only the rows, because a fork of a clown has them too.
const createTab = require('./tab');
const addResults = require('./result');
// The command moves the figure now. A chat that opens later does not repeat it.
const MOVE = 'clown-move',LATE_MS = 10_000;

module.exports = function clownRoutines(circus) {
  circus.addStyles(require('./styles'));
  const storeOf = () => window.demo?.projects?.clowns;
  let tab,movedAt = 0;
  circus.on('entries',() => {
    const last = circus.chat.entries(MOVE).at(-1);
    if (!last || last.time <= movedAt || Date.now() - last.time > LATE_MS) return;
    movedAt = last.time;
    window.demo.clownFigure?.move(last.name);
  });
  addResults(circus,{storeOf,show:routine => tab?.show(routine)});
  circus.fromWindow(() => {
    const store = storeOf(),id = window.demo.projects?.id();
    if (tab || !store?.of(id)) return;
    tab = createTab(circus,store,id);
    addEventListener('pagehide',store.watch(news => {
      tab.paint();
      if (news.show === id) tab.show(news.routine);
      // In the prototype nobody else keeps the history of the chat.
      if (news.result && news.clown === id) circus.chat.addEntry(addResults.TYPE,news.result);
    }));
  });
};
