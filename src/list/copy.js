// What this computer keeps of the list of Circus Core: the last rows and parts that it told, and the operations that it has
// not confirmed. So a window shows the list at once, also without Core, and a change survives the end of the window.
//
// All windows of the app have one copy, and each window has a queue of its own. Each row, part and operation has its own key,
// so that a move does not write the comments again.

const COPY = 'circus.list/copy/';
const ABOUT = COPY + 'about';
const QUEUE = 'circus.list/queue/';
const DIGITS = 12;

const partKey = ({row,key}) => JSON.stringify([row,key]);

/** storage: that of the browser. window: the ID of the stored window. fault(text, error) tells about a full storage. */
module.exports = function createCopy({storage,window,fault}) {
  const read = key => JSON.parse(storage.getItem(key));
  const keysOf = start => Array.from({length:storage.length},(_,at) => storage.key(at)).filter(key => key.startsWith(start));
  let about = read(ABOUT);
  const load = (kind, keyOf) => new Map(about && keysOf(COPY + kind).map(read).map(value => [keyOf(value),value]));
  const rows = load('row/',({id}) => id),parts = load('part/',partKey);

  const queueKey = serial => QUEUE + window + '/' + String(serial).padStart(DIGITS,'0');
  const queue = keysOf(QUEUE + window + '/').sort().map(key => ({key,operation:read(key)}));
  let serial = Number(queue.at(-1)?.key.slice(-DIGITS) ?? 0);

  function store(write) {
    try {write()}
    catch (error) {
      // Half of a copy must not look like a whole one.
      storage.removeItem(ABOUT);
      fault('The copy of the list was not stored:',error);
    }
  }
  function storeQueued({key,operation}) {
    try {storage.setItem(key,JSON.stringify(operation))}
    catch (error) {fault('A change of the list is only in this window:',error)}
  }

  /** The stored copy is always whole up to its number. So a window that is behind another one leaves it as it is. */
  function storeNews(news, isWhole) {
    const stored = read(ABOUT);
    if (!isWhole && (stored?.generation !== news.generation || stored.rev >= news.rev)) return;
    if (isWhole) for (const key of keysOf(COPY)) storage.removeItem(key);
    for (const id of news.removed) {
      storage.removeItem(COPY + 'row/' + id);
      for (const key of keysOf(COPY + 'part/' + JSON.stringify([id]).slice(0,-1) + ',')) storage.removeItem(key);
    }
    for (const row of news.rows) storage.setItem(COPY + 'row/' + row.id,JSON.stringify(row));
    for (const part of news.parts) storage.setItem(COPY + 'part/' + partKey(part),JSON.stringify(part));
    storage.setItem(ABOUT,JSON.stringify(about));
  }

  return {
    /** {list, generation, rev} of Core, or null before its first answer. */
    about:() => about,
    rows:() => [...rows.values()],
    parts:() => [...parts.values()],
    part:(row, key) => parts.get(partKey({row,key})),
    /** Takes an answer of GET /list. isWhole: it has everything and not only the news. */
    take(news, isWhole) {
      about = {list:news.list,generation:news.generation,rev:news.rev};
      if (isWhole) for (const map of [rows,parts]) map.clear();
      for (const id of news.removed) {
        rows.delete(id);
        for (const [key,part] of parts) if (part.row === id) parts.delete(key);
      }
      for (const row of news.rows) rows.set(row.id,row);
      for (const part of news.parts) parts.set(partKey(part),part);
      store(() => storeNews(news,isWhole));
    },

    /** The operations that Core has not confirmed, the oldest first. */
    queue:() => queue.map(({operation}) => operation),
    add(operation) {
      const queued = {key:queueKey(++serial),operation};
      queue.push(queued);
      storeQueued(queued);
    },
    /** Puts another operation in the place of a queued one, or nothing. */
    replace(id, operation) {
      const at = queue.findIndex(queued => queued.operation.id === id);
      if (operation) storeQueued(Object.assign(queue[at],{operation}));
      else storage.removeItem(queue.splice(at,1)[0].key);
    },
    /** Those of windows that ended before Core confirmed them. A window that is still open sends its own too: Core does
     * nothing the second time. */
    takeOver() {
      return keysOf(QUEUE).filter(key => !key.startsWith(QUEUE + window + '/')).sort()
        .map(key => ({operation:read(key),done:() => storage.removeItem(key)}));
    }
  };
};
