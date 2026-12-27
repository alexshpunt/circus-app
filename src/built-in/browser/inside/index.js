// The text of the script that the app puts into each real page.
const signIn = require('./sign-in');
// The host asks for the next messages and gives its own (windows/PageScript.cs). It has no other way in: the events
// of the debugger would make the page look like one under a robot, and some sites refuse that.
/** insideSource: the text of startInside(), see addComments() of circus. */
module.exports = insideSource => `(() => {
  if (window !== top || globalThis.circus) return;
  ${insideSource}
  const signIn = ${signIn};
  const queue = [];
  let asked = null;
  function answer() {
    if (!asked || !queue.length) return;
    asked(JSON.stringify(queue.splice(0)));
    asked = null;
  }
  const {take,begin} = startInside({send(message) {queue.push(message);answer()}});
  // The host counts its documents. A request for the one before can still land here, because two processes of the
  // browser give the same number to their pages. It gets nothing, and the first request of a new number starts over.
  let latest = 0;
  globalThis.circus = {take,signIn:(number,login) => number === latest ? signIn(login) : 'gone',next:number => new Promise(resolve => {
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
