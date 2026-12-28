// What goes on with the terminals of the chat besides their output: who stops one, who types, what failed.

const createCleared = require('./cleared');

/** changed(): something here is another way now. */
module.exports = function createWork({terminals,changed}) {
  // stopping, taken: ids. broken: the screens without a connection, as {id: that of the terminal}. faults: why a stop failed.
  // starting: how many terminals of the user start now.
  let starting = 0;
  const stopping = new Set(),taken = new Set(),faults = new Map(),broken = new Set(),cleared = createCleared(changed);
  const known = () => terminals.list().filter(({id,isRunning}) => isRunning || !cleared.has(id)),find = id => known().find(one => one.id === id);
  const work = {
    known,find,
    /** Those of the agent that run. */
    running:() => known().filter(({isRunning,isOwn}) => isRunning && !isOwn),
    ended:() => known().filter(({isRunning}) => !isRunning),
    /** screen: see `terminals.attach` of the chat. */
    attach(id, screen) {
      const own = {id};
      const line = terminals.attach(id,{...screen,lost(isLost) {
        if (isLost) broken.add(own);
        else broken.delete(own);
        changed();
      }});
      return {...line,close() {
        broken.delete(own);
        line.close();
      }};
    },
    of:id => ({isStopping:stopping.has(id),fault:faults.get(id),isLost:[...broken].some(own => own.id === id),isTaken:taken.has(id)}),
    tidy() {
      const isRunning = id => find(id)?.isRunning;
      // The core still has to drop an ended one of the user, and that can fail too.
      const canStop = id => isRunning(id) || find(id)?.isOwn;
      for (const id of taken) if (!isRunning(id)) taken.delete(id);
      for (const kept of [stopping,faults]) for (const id of kept.keys()) if (!canStop(id)) kept.delete(id);
    },
    take(id, on) {
      if (on) taken.add(id);
      else taken.delete(id);
      changed();
    },
    /** Takes ended terminals off the list, with their output. */
    clear(ids = work.ended().map(({id}) => id)) {
      const isOwn = id => find(id)?.isOwn;
      // Nobody but the user needs the output of their own, so the core drops it.
      ids.filter(isOwn).forEach(work.stop);
      cleared.add(ids.filter(id => !isOwn(id)));
      changed();
    },
    isStarting:() => starting > 0,
    /** Starts a terminal of the user with this ID. */
    async start(id) {
      starting++;
      changed();
      try { await terminals.start(id); } finally {
        starting--;
        changed();
      }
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
