// What the answers keep, so that nothing loads or jumps twice: the content of files, and how high each place was.
const KEY = 'circus.embed-heights',MOST_HEIGHTS = 600,SAVE_MS = 500;
const LOOK_MS = 1000;

/** Keeps the results that were used last, up to this total weight. */
function createCache({most,weigh = () => 1}) {
  const kept = new Map();
  let total = 0;
  function drop(key) {
    if (!kept.has(key)) return;
    total -= kept.get(key).weight;
    kept.delete(key);
  }
  return {
    get(key) {
      const entry = kept.get(key);
      if (!entry) return;
      kept.delete(key);
      kept.set(key,entry);
      return entry.value;
    },
    set(key,value) {
      drop(key);
      const weight = weigh(value,key);
      if (weight > most) return;
      kept.set(key,{value,weight});
      total += weight;
      for (const old of kept.keys()) {
        if (total <= most) break;
        drop(old);
      }
    },
    drop,
    clear() {
      kept.clear();
      total = 0;
    }
  };
}

/** A short name for a text of any length. */
function nameOf(text) {
  let a = 0xdeadbeef,b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code,2654435761);
    b = Math.imul(b ^ code,1597334677);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

/** The heights stay after a restart, so an old chat opens at its full height. Each chat is a page of its own. */
function createHeights() {
  const read = () => {try {return JSON.parse(localStorage.getItem(KEY)) ?? {}} catch {return {}}};
  const known = read(),fresh = new Map();
  let timer;
  function save() {
    timer = undefined;
    // Another chat can have written meanwhile. The last ones are at the end.
    const all = read();
    for (const [name,height] of fresh) {
      delete all[name];
      all[name] = height;
    }
    fresh.clear();
    try {localStorage.setItem(KEY,JSON.stringify(Object.fromEntries(Object.entries(all).slice(-MOST_HEIGHTS))))} catch {}
  }
  addEventListener('pagehide',() => fresh.size && save());
  return {
    get:name => known[name],
    set(name,height) {
      // The place of a hidden chat has no height.
      if (!(height > 0) || known[name] === height) return;
      known[name] = height;
      fresh.set(name,height);
      timer ??= setTimeout(save,SAVE_MS);
    }
  };
}

/** The same disk, but a file that did not change is not read again. */
function withMemory(disk,cache) {
  // One look at the file is enough for all steps of its loading, because the machine can be far away.
  const looks = new Map();
  function look(path,stamp) {
    looks.set(path,stamp);
    setTimeout(() => looks.get(path) === stamp && looks.delete(path),LOOK_MS);
    return stamp;
  }
  const stampOf = path => looks.get(path) ?? look(path,disk.stampOf(path));
  async function once(kind,path,read) {
    const stamp = await stampOf(path),key = [kind,disk.place(),path,stamp].join('\n');
    const known = cache.get(key);
    if (known) return known;
    const work = read();
    cache.set(key,work);
    try {
      const content = await work;
      if (!content) cache.drop(key);
      return content;
    } catch (error) {
      cache.drop(key);
      throw error;
    }
  }
  return {
    ...disk,stampOf,
    async find(name) {
      const found = await disk.find(name);
      if (found && !found.folder) look(found.path,Promise.resolve(disk.stampIn(found)));
      return found;
    },
    load:path => once('load',path,() => disk.load(path)),
    async blob(path,most = Infinity) {
      const blob = await once('blob',path,() => disk.blob(path,most));
      return blob && blob.size <= most ? blob : null;
    }
  };
}
module.exports = {createCache,createHeights,nameOf,withMemory};
