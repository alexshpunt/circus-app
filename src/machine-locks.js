// Locks as navigator.locks, but for all windows of this computer. The browser keeps its locks apart for each installed
// app, and two Circus apps can run at the same time, so the Windows program keeps a second lock with the same name.
const RETRY_MS = 300;

/** own: navigator.locks. service: ask('take' | 'leave' | 'isTaken', {name}), or nothing without the Windows program. */
module.exports = function createMachineLocks({own,service}) {
  return {
    /** request(name, {ifAvailable}, use): use(lock) holds it until it ends, and gets null if it is not available. */
    request(name, ...rest) {
      const use = rest.pop(),{ifAvailable = false} = rest[0] ?? {};
      return own.request(name,{ifAvailable},async lock => {
        if (!lock) return use(null);
        while (service && !await service.ask('take',{name})) {
          if (ifAvailable) return use(null);
          await new Promise(resolve => setTimeout(resolve,RETRY_MS));
        }
        try {
          return await use(lock);
        } finally {
          service?.ask('leave',{name});
        }
      });
    },
    async isTaken(name) {
      const {held} = await own.query();
      return held.some(lock => lock.name === name) || !!await service?.ask('isTaken',{name});
    }
  };
};
