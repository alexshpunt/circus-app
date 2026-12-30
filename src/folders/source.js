// The folders of the machines for all chats of the page: the last ones of the user, and what is in a folder. The
// prototype has no machines, so it takes both from samples and forgets its last folders with the page.
const samples = require('folders/samples');
const {shown,fromHome,withHome} = require('links/names');
const KEY = 'circus.recent-folders';
const MOST = 8;
const THIS_COMPUTER = 'laptop-wsl';

/**
 * host: the window around the chats. nameOf(machine): its name for the user.
 * ofChats(machine): the folders of the chats there, the oldest first. They fill the list until the user has used enough.
 */
module.exports = function connectFolders({host,nameOf,ofChats}) {
  const link = host.agents;

  function known() {
    if (!link) return host.sampleFolders ??= structuredClone(samples.recent);
    try {
      return JSON.parse(localStorage.getItem(KEY)) ?? {};
    } catch {
      return {};
    }
  }
  function recent(machine) {
    const used = known()[machine] ?? [];
    if (!link) return used;
    const home = link.on(machine).home();
    // An agent can tell the same folder with the whole path of the home.
    return [...new Set([...used,...ofChats(machine).reverse()].map(path => fromHome(path,home)))].slice(0,MOST);
  }
  return {
    here:THIS_COMPUTER,nameOf,recent,
    /** The path for the user. ~ alone says too little, so it becomes the whole path of the home when the machine told it. */
    wholeHome(path, machine = THIS_COMPUTER) {
      const home = link ? link.on(machine).home() : samples.home(machine);
      return path === '~' && home ? shown(home) : path;
    },
    /** The folder is the first of the list from now on. */
    use(machine, path) {
      const all = known();
      all[machine] = [path,...(all[machine] ?? []).filter(other => other !== path)].slice(0,MOST);
      if (!link) return;
      // A full storage must not stop a launch.
      try {localStorage.setItem(KEY,JSON.stringify(all))}
      catch (error) {console.error('The last folders were not stored:',error)}
    },
    /**
     * The folder dialog of the system: choose(start) resolves with the path, or with null after a cancellation. Nothing
     * when the system cannot show the folders of the machine: on another machine, in the prototype and in an older app.
     */
    systemDialog(machine) {
      if (!host.folderDialog || machine !== THIS_COMPUTER) return;
      return async start => {
        const home = link.home();
        const path = await host.folderDialog.ask('choose',{start:shown(withHome(start || '~',home))});
        return path && fromHome(path,home);
      };
    },
    /** Resolves with {path, folders}: the whole path and the names in it, or with null when there is no such folder. */
    async look(machine, path) {
      if (!link) return samples.look(machine,path);
      const there = link.on(machine);
      await there.opened;
      const found = await there.file('look',{path,folder:'~'});
      if (found?.kind !== 'folder') return null;
      return {path:shown(found.path),folders:found.entries.filter(({folder}) => folder).map(({name}) => name)};
    }
  };
};
