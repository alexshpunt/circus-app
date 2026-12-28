// What goes on with the terminals of the chat besides their output: who stops one, who types, what failed.

const createCleared = require('./cleared');

/** changed(): something here is another way now. */
module.exports = function createWork({terminals,changed}) {
  // stopping, taken: ids. broken: {id: how many of its screens have no connection}. faults: why a stop failed.
  const stopping = new Set(),taken = new Set(),faults = new Map(),broken = new Map(),cleared = createCleared(changed);
  const known = () => terminals.list().filter(({id,isRunning}) => isRunning || !cleared.has(id)),find = id => known().find(one => one.id === id);
  const work = {
    known,find,
    running:() => known().filter(({isRunning}) => isRunning),
    ended:() => known().filter(({isRunning}) => !isRunning),
    /** screen: see `terminals.attach` of the chat. */
    attach(id, screen) {
      let isBroken = false;
      function setBroken(next) {
        if (isBroken === next) return;
        isBroken = next;
        broken.set(id,(broken.get(id) ?? 0) + (next ? 1 : -1));
      }
      const line = terminals.attach(id,{...screen,lost(isLost) {
        setBroken(isLost);
        changed();
      }});
      return {...line,close() {
        setBroken(false);
        line.close();
      }};
    },
    of:id => ({isStopping:stopping.has(id),fault:faults.get(id),isLost:broken.get(id) > 0,isTaken:taken.has(id)}),
    tidy() {
      for (const kept of [stopping,faults,taken,broken]) for (const id of kept.keys()) if (!find(id)?.isRunning) kept.delete(id);
    },
    take(id, on) {
      if (on) taken.add(id);
      else taken.delete(id);
      changed();
    },
    /** Takes ended terminals off the list, with their output. */
    clear(ids = work.ended().map(({id}) => id)) {
      cleared.add(ids);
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
