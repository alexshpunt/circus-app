// The text of the script that the Windows app puts into each page of webPages that takes comments.
// The host asks for the next messages and gives its own (windows/PageScript.cs). It has no other way in: the events
// of the debugger would make the page look like one under a robot, and some sites refuse that.
const insideSource = require('live-page/source');

/**
 * inside: the text of a function inside(send) for each document of the page. send(value) goes to onMessage(value). What it
 * sends before the first request of the host is lost. It can return functions that the host calls by their name.
 */
module.exports = (inside = '() => {}') => `(() => {
  if (window !== top || globalThis.circus) return;
  ${insideSource}
  const queue = [];
  let asked = null;
  function answer() {
    if (!asked || !queue.length) return;
    asked(JSON.stringify(queue.splice(0)));
    asked = null;
  }
  function send(message) {
    queue.push(message);
    answer();
  }
  const {take,begin} = startInside({send});
  const calls = (${inside})(own => send({own})) ?? {};
  // The host counts its documents. A request for the one before can still land here, because two processes of the
  // browser give the same number to their pages. It gets nothing, and the first request of a new number starts over.
  let latest = 0;
  const forLatest = run => (number,...values) => number === latest ? run(...values) : 'gone';
  globalThis.circus = {...Object.fromEntries(Object.entries(calls).map(([name,run]) => [name,forLatest(run)])),take,next:number => new Promise(resolve => {
    if (number < latest) return resolve('[]');
    asked?.('[]');
    asked = resolve;
    if (number > latest) {
      latest = number;
      queue.length = 0;
      begin();
    }
    answer();
  })};
})()`;
