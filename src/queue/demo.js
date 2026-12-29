// The same actions on the queue of the prototype, which has no agent. See real/queue.js.
const UNDO_MS = 6000;

/**
 * queue(): the list. run: {isWorking(), stop(), next()}. clock: the one of the prototype. left(entries): they are gone.
 * changed(): draws the chat.
 */
module.exports = function createDemoQueue({queue,run,clock,left,changed}) {
  let removed = [];
  // An edited message holds the ones behind it.
  const free = () => {
    const held = queue().findIndex(({isHeld}) => isHeld);
    return held < 0 ? queue() : queue().slice(0,held);
  };
  function goOn() {
    if (!run.isWorking() && free().length) run.next();
    changed();
  }
  return {
    free,
    can:() => ({now:true,edit:true,remove:true}),
    sendNow(entries) {
      const list = queue();
      for (const entry of entries.toReversed()) {
        list.splice(list.indexOf(entry),1);
        list.unshift(Object.assign(entry,{isHeld:false}));
      }
      if (run.isWorking()) run.stop();
      goOn();
    },
    async hold(entry) {
      entry.isHeld = true;
      changed();
    },
    async release(entry, text) {
      entry.isHeld = false;
      if (text !== undefined) entry.value = text;
      goOn();
    },
    remove(entries) {
      const list = queue();
      for (const entry of entries) {
        const at = list.indexOf(entry),own = {entry,next:list[at + 1]?.id};
        list.splice(at,1);
        removed.push(own);
        clock.after(() => {
          if (!removed.includes(own)) return;
          removed = removed.filter(other => other !== own);
          left([entry]);
          changed();
        },UNDO_MS);
      }
      changed();
    },
    removed:() => removed,
    undo() {
      for (const {entry,next} of removed.toReversed()) {
        const at = queue().findIndex(({id}) => id === next);
        queue().splice(at < 0 ? queue().length : at,0,entry);
      }
      removed = [];
      goOn();
    }
  };
};
