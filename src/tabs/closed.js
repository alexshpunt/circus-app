// The tabs that were closed, the last one at the end. alive tells whether an entry can still open.
const LIMIT = 20;

module.exports = function createClosed(alive = () => true) {
  const entries = [];
  function last() {
    while (entries.length && !alive(entries.at(-1))) entries.pop();
    return entries.at(-1);
  }
  return {
    add(entry) {
      entries.push({...entry,time:Date.now()});
      if (entries.length > LIMIT) entries.shift();
    },
    take() {
      last();
      return entries.pop();
    },
    forget(isGone) {
      entries.splice(0,Infinity,...entries.filter(entry => !isGone(entry)));
    },
    // The time of the last closing, or 0.
    at:() => last()?.time ?? 0
  };
};
