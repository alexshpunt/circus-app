// What goes on with the terminals of the chat besides their output: who stops one, who types, what failed.

/** changed(): something here is another way now. */
module.exports = function createWork({terminals,changed}) {
  // stopping, taken: ids. faults: why a stop failed.
  const stopping = new Set(),taken = new Set(),faults = new Map();
  const known = () => terminals.list(),find = id => known().find(one => one.id === id);
  const work = {
    known,find,
    running:() => known().filter(({isRunning}) => isRunning),
    ended:() => known().filter(({isRunning}) => !isRunning),
    attach:terminals.attach,
    of:id => ({isStopping:stopping.has(id),fault:faults.get(id),isLost:!!find(id)?.isLost,isTaken:taken.has(id)}),
    tidy() {
      for (const kept of [stopping,faults,taken]) for (const id of kept.keys()) if (!find(id)?.isRunning) kept.delete(id);
    },
    take(id, on) {
      if (on) taken.add(id);
      else taken.delete(id);
      changed();
    },
    /** Takes ended terminals off the list, with their output. */
    clear(ids = work.ended().map(({id}) => id)) {
      terminals.forget(ids);
      changed();
    },
    async stop(id) {
      if (stopping.has(id)) return;
      stopping.add(id);
      faults.delete(id);
      changed();
      // It still stands as stopping after the answer, until the agent tells its end.
      try { await terminals.stop(id); } catch (error) {
        stopping.delete(id);
        faults.set(id,error.message);
      }
      changed();
    }
  };
  return work;
};
