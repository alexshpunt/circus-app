// The ended terminals that the user took off the list. The core still has them, so the agent can read them.
const KEY = 'circus.terminals.cleared';
/** The core forgets old terminals long before that. */
const MOST = 1000;

/** changed(): another window cleared some. Returns {has(id), add(ids)}. */
module.exports = function createCleared(changed) {
  function read() {
    try { return JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { return []; }
  }
  let ids = new Set(read());
  window.addEventListener('storage',({key}) => {
    if (key !== KEY) return;
    ids = new Set(read());
    changed();
  });
  return {
    has:id => ids.has(id),
    add(more) {
      ids = new Set([...read(),...more].slice(-MOST));
      localStorage.setItem(KEY,JSON.stringify([...ids]));
    }
  };
};
