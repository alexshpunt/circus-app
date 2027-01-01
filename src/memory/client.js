// The memory of one machine, as Circus Core keeps it. All chats of the window on this machine read the same client. The agents
// write with `circus memory`. The user only deletes a record and takes a change back.
const GATHER_MS = 100,LIMIT = 1000;

/**
 * ask({method, path, body}): resolves with {status, body}, and rejects when Circus Core is not there.
 * watch(run): run() after each change of the memory, also when Circus Core comes back. Returns a function that stops it.
 */
module.exports = function createMemoryClient({ask,watch}) {
  // catalogs also has those that lost their last record, because a deleted record still names its place.
  const listeners = new Set(),catalogs = new Map(),longer = new Map();
  let filled = [],records = [],byNumber = new Map(),steps = [],state = 'waiting',error = '',round = 0,newest,timer;
  /** A step names its place, because a deleted record can be the last one of its catalog. */
  function keepPlaces(changes) {
    for (const {now,place} of changes) if (place && !catalogs.has(now.catalog)) catalogs.set(now.catalog,{...place,id:now.catalog,name:place.catalog,description:''});
    return changes;
  }
  const tell = () => {for (const listener of [...listeners]) listener()};

  async function request(method, path, body) {
    const answer = await ask({method,path,...body && {body}});
    if (answer.status >= 400) throw Object.assign(new Error(answer.body?.error ?? `The memory answered ${answer.status}`),{status:answer.status});
    return answer.body;
  }
  /** Resolves when the newest state is here, also when a later read overtakes this one. */
  const read = () => newest = readOnce();
  async function readOnce() {
    const mine = ++round;
    try {
      const [all,changes] = await Promise.all([request('GET','/memory'),request('GET','/memory/steps?limit=' + LIMIT)]);
      if (mine !== round) return newest;
      [filled,records,steps] = [all.catalogs,all.records,changes];
      for (const catalog of filled) catalogs.set(catalog.id,catalog);
      keepPlaces(steps);
      byNumber = new Map(records.map(record => [record.number,record]));
      longer.clear();
      [state,error] = ['here',''];
    } catch (fault) {
      if (mine !== round) return newest;
      // A Circus Core from before the memory. It becomes newer while the window is open.
      if (fault.status === 404) [filled,records,steps,byNumber,state,error] = [[],[],[],new Map(),'old',''];
      else [state,error] = [state === 'here' ? 'here' : 'failed',fault.message];
    }
    tell();
  }
  /** The changes of a record, the newest first. The old ones of a long history come later. */
  function stepsOf(number) {
    const recent = steps.filter(step => step.number === number),isWhole = steps.length < LIMIT || recent.at(-1)?.before === null;
    if (!isWhole && !longer.has(number)) {
      const mine = round;
      longer.set(number,undefined);
      request('GET',`/memory/steps?number=${number}&limit=${LIMIT}`).then(found => {
        if (mine !== round) return;
        longer.set(number,keepPlaces(found));
        tell();
      // The recent ones stay in view, and the next change of the memory asks again.
      },() => {});
    }
    return longer.get(number) ?? recent;
  }
  /** The record, also a deleted one. */
  function get(number) {
    const known = byNumber.get(number),last = !known && stepsOf(number)[0];
    if (!last) return known;
    return {...last.now,number,version:last.version,project:catalogs.get(last.now.catalog)?.project,from:stepsOf(number).at(-1).by};
  }
  /** Resolves when the new state is here. Fails when an agent changed the record meanwhile, and nothing is stored then. */
  async function change(path, {number,version}) {
    try {
      await request('POST',path,{user:true,number,version});
    } catch (fault) {
      if (fault.status !== 409) throw fault;
      await read();
      throw new Error('An agent changed this record first.');
    }
    await read();
  }
  const stop = watch(() => {
    // An agent often writes several times in a row.
    clearTimeout(timer);
    timer = setTimeout(read,GATHER_MS);
  });
  read();
  return {
    read,get,stepsOf,
    stop() {
      stop?.();
      clearTimeout(timer);
    },
    /** 'waiting', 'here', 'old' for a Circus Core without a memory, or 'failed'. */
    state:() => state,
    error:() => error,
    /** Those with a record. */
    catalogs:() => filled,
    catalog:id => catalogs.get(id),
    records:() => records,
    /** The last changes of all records, the newest first: {number, version, time, what, by, now, before}. */
    steps:() => steps,
    remove:record => change('/memory/delete',record),
    /** Takes back the change that made this version. The same again brings the change back. */
    undo:record => change('/memory/undo',record),
    /** Returns a function that stops it. */
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
};
