// The plain data that the window half of an extension keeps on this computer, by its own names. A name that is a list as JSON,
// such as ["cleared","n12"], with the ID of a chat in it is data of this chat. The list of all windows has it too.
const PREFIX = 'circus.extension.';
const keyOf = (extension, name) => `${PREFIX}${extension}/${name}`;
const watchers = new Set(),writers = new Set();

function get(extension, name) {
  try { return JSON.parse(localStorage.getItem(keyOf(extension,name))) ?? undefined; } catch { return undefined; }
}
function write(extension, name, value) {
  try {
    if (value === undefined) localStorage.removeItem(keyOf(extension,name));
    else localStorage.setItem(keyOf(extension,name),JSON.stringify(value));
  } catch {}
}
/** Adds run to a set. Returns the function that takes it out. */
const addTo = set => run => {
  set.add(run);
  return () => set.delete(run);
};

/** Another window changed data. */
function tell(extension, name) {
  for (const run of [...watchers]) run(extension,name);
}

module.exports = {
  get,tell,
  /** For the extension itself. */
  set(extension, name, value) {
    write(extension,name,value);
    for (const run of writers) run(extension,name);
  },
  /** Data that another window changed. */
  take(extension, name, value) {
    write(extension,name,value);
    tell(extension,name);
  },
  /** All data: [{extension, name}]. */
  all:() => Object.keys(localStorage).filter(key => key.startsWith(PREFIX) && key.includes('/')).map(key => {
    const at = key.indexOf('/');
    return {extension:key.slice(PREFIX.length,at),name:key.slice(at + 1)};
  }),
  /** run(extension, name) after take() and tell(). */
  onTake:addTo(watchers),
  /** run(extension, name) after set(). */
  onSet:addTo(writers)
};
