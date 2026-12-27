// Which extensions the user turned off. The settings of the agent host have the choice. A copy in the browser storage
// answers until the host does, and it is the only one where there is no host.
const KEY = 'circus.extensions-off';

/** source: the link to the agent host, or nothing. */
module.exports = function createSwitches(source) {
  const watchers = new Set(),waiting = new Map(); // {name: on}, chosen before the host answered
  let copy = [];
  copy = readCopy();

  function readCopy() {
    try { return JSON.parse(localStorage.getItem(KEY)) ?? []; }
    // A page in a sandbox has no storage.
    catch { return copy; }
  }
  function keepCopy(off) {
    copy = off;
    try { localStorage.setItem(KEY,JSON.stringify(off)); } catch {}
  }
  const known = () => source?.settings() && (source.settings().extensions_off ?? []);
  const withSwitch = (off,name,on) => [...off.filter(other => other !== name),...on ? [] : [name]];
  const tell = () => {for (const run of watchers) run()};

  async function send(off) {
    const {extensions_off:_,...settings} = source.settings();
    await source.changeSettings({...settings,extensions_off:off});
  }
  function meetHost() {
    const off = known();
    if (!off) return;
    if (waiting.size) {
      const next = [...waiting].reduce((off,[name,on]) => withSwitch(off,name,on),off);
      waiting.clear();
      // The change of the settings comes back here.
      return void send(next).catch(error => console.error(error));
    }
    if (off.join() !== copy.join()) keepCopy(off);
    tell();
  }
  if (source) window.addEventListener('pagehide',source.watch(meetHost));
  // Another chat of the window changed the copy.
  window.addEventListener('storage',({key}) => {
    if (key !== KEY) return;
    copy = readCopy();
    tell();
  });
  meetHost();

  return {
    isOn:name => !(known() ?? copy).includes(name),
    /** Resolves when the choice is stored. */
    async set(name, on) {
      const off = known();
      if (off) return send(withSwitch(off,name,on));
      if (source) waiting.set(name,on);
      keepCopy(withSwitch(copy,name,on));
      tell();
    },
    watch(run) {
      watchers.add(run);
      return () => watchers.delete(run);
    }
  };
};
