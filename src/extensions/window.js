// Runs the half of an extension that a window has once, next to the sidebar. It knows all chats, also those that are not
// open. `circus.window` in package.json names its script. The other half runs in each chat, see index.js.
const FOLDER = '/extension-windows/';
// A server of an extension ends some minutes after the last word of its window, see real/servers.mjs.
const RENEW_MS = 60000;
// How long a server that listens can stay out of reach of the page.
const REACH_MS = 15000;
const PROBE_MS = 100;
const stored = require('extensions/stored');

/**
 * builtIn: [{name, title, source, window, instructions, packages}], see bundle.mjs. packages(): those of the machine, where window is
 * the address of a script, see real/extensions.mjs. switches: see switches.js. agents: the link to
 * the agent hosts, or nothing. settings: see settings/catalogue.js. locks: see machine-locks.js. addButton, addList, openPage(name, id), chats: what the sidebar gives, see
 * sidebar/extensions.js.
 */
module.exports = function createWindowHalves({builtIn,packages = () => [],switches,settings,agents,locks,addButton,addList,openPage,chats}) {
  const running = new Map(),followers = new Set();
  const halves = () => [...builtIn,...packages().filter(({name}) => !builtIn.some(own => own.name === name))].filter(({window}) => window);
  // The scripts of a package come from its folder, and the ones of a built-in extension are in the page.
  const folderOf = ({name,source}) => `${source ? FOLDER : '/extensions/'}${name}/`;

  const tellCalls = () => chats.callUser([...running.values()].flatMap(({calls = []}) => calls));
  // What the window halves tell the agents on top of the package: {name: lines}.
  const told = new Map();
  function bring() {
    agents?.bring(builtIn.map(({name,instructions,packages,files}) => ({name,instructions:told.get(name) ?? instructions,packages,files}))
      .filter(({instructions,packages,files}) => instructions || packages || files));
  }
  function takeBack(own) {
    own.given = undefined;
    for (const undo of own.undo.splice(0).reverse()) undo();
  }
  // The two halves are one extension, so it goes off in all chats too.
  function fail(own, error) {
    if (own.error || running.get(own.extension.name) !== own) return;
    console.error(error);
    own.error = error;
    takeBack(own);
    for (const {name,failed} of [...followers]) if (name === own.extension.name) failed(error);
  }
  function start(extension) {
    const {name} = extension,own = {extension,undo:[]};
    running.set(name,own);
    const guard = run => (...values) => {
      try { return run(...values); } catch (error) { fail(own,error); }
    };
    const circus = {
      /**
       * Adds a button next to the name Circus. icon: a name from action-icons.js, or an SVG. Returns {update({count, title, tone, hidden})}.
       * tone: "calls" or "urgent". hidden: true while the button has nothing to show.
       */
      addButton({name,icon,press}) {
        const button = addButton({name,icon,press:guard(press)});
        own.undo.push(button.remove);
        return {update:button.update};
      },
      /**
       * Adds a list that stands in the sidebar in place of the chats. The rest of the window stays as it is, and a row leads
       * to a chat. rows(): see add() in window-pages/index.js, but without chosen: the row that the user chose last is marked
       * while its chat is the selected one. choose(id): the user chose a row. Returns {open(), close(), isOpen(), update(),
       * ids(), chosen(), mark(id)}. update() draws the rows again. ids(): the rows of the open list in their order, without
       * those that the search hides. mark(id): the user goes on to this row without a press on it, so chosen() is this one.
       */
      addList({title,rows,choose}) {
        const list = addList({title,rows:guard(rows),choose:guard(choose)});
        own.undo.push(list.close);
        return list;
      },
      /** Opens the page of the extension in the chat in use, see addPage() in api.js. id: goes to its choose(). */
      openPage:id => openPage(name,id),
      /**
       * Plain data on this computer, by a name. It outlives a restart. Undefined removes it. If the name is a list as JSON
       * with the ID of a chat in it, such as JSON.stringify(['cleared',chat]), all windows and apps of this computer share the
       * value, and watch(run) calls run(key) after another window changed it. When two windows change one list, both changes stay.
       */
      storage:{
        get:key => stored.get(name,key),
        set:(key, value) => stored.set(name,key,value),
        watch(run) {
          const tell = guard(run);
          own.undo.push(stored.onTake((extension, key) => {if (extension === name) tell(key)}));
        }
      },
      /** The settings that an agent can change for the user. See settings/catalogue.js. */
      settings:{
        /** Adds some of the extension: a function that returns [{name, title, about, values, get(), set(value), accepts(value)}]. */
        add(list) {own.undo.push(settings.add(guard(list)))},
        /** Returns [{name, title, about, values, value}]. name: only this one. */
        list:name => settings.list(name),
        /** Resolves with {name, title, from, to}. */
        change:(name, value) => settings.change(name,value)
      },
      /**
       * request(name, {ifAvailable}, use) and isTaken(name): locks for all windows of this computer, also of two installed Circus
       * apps, see machine-locks.js. Begin a name with the one of the extension.
       */
      locks,
      /** Gives a value to the half in each chat, also to those that open later. See fromWindow() in api.js. */
      toChats(value) {
        // Work from before the switch can end later, and must not take the place of the new state.
        if (own.error || running.get(name) !== own) return;
        own.given = value;
        for (const follower of [...followers]) if (follower.name === name) follower.run(value);
      },
      /** Runs a command that the core half added to circus, on this computer. Null in a window without agents. See api.js. */
      command:agents ? words => agents.command(words) : null,
      /**
       * Starts a server from circus.servers of package.json, on this computer, and keeps it until close() or until the
       * extension goes off. The page of the app can show its address in a frame. run(address) runs again when the server
       * started again, and run(undefined, error) when it failed. words: what the program gets after its name, such as the folder that
       * it shows. Each list of words has a server of its own. Returns {close()}. Null in a window without agents.
       */
      openServer:agents?.openServer ? (server, run, words = []) => openServer(own,server,words,guard(run)) : null,
      /**
       * Changes what the agents of new sessions read about the extension: lines as in circus.instructions of
       * package.json, or nothing. It holds until the extension goes off.
       */
      instruct(lines) {
        if (JSON.stringify(lines) === JSON.stringify(told.get(name))) return;
        if (!own.instructs) {
          own.instructs = true;
          own.undo.push(() => {
            own.instructs = false;
            if (told.delete(name)) bring();
          });
        }
        if (lines) told.set(name,lines); else told.delete(name);
        bring();
      },
      /** The chats of the sidebar without the archive. */
      chats:{
        /** Returns their IDs. */
        list:chats.list,
        /** Returns {name, icon, place}, or undefined. icon: HTML. place: of its files, see addFiles() in comments.js. */
        describe:chats.describe,
        /**
         * Finds the messages with a code block of this language, also in chats that are not open, and the messages of
         * the user after them. run([{chat, messages: [{from_user, text, time}]}]) runs for each machine as soon as it
         * answers, with the messages in the order of the chat. A message that an extension of Pi wrote in the name of
         * the user is not there. ids: only these chats. The last message can be unfinished. type: each chat with such a
         * message also gets `entries`, the data of this type in its history, see addEntry().
         */
        findBlocks:(language, run, ids, type) => chats.findBlocks(language,guard(run),ids,type),
        /**
         * Calls run(ids) at most once in a second, after a message or an entry came to these chats, or a chat joined or left the
         * list. The steps and the thoughts of an agent do not call it.
         */
        watch(run) {own.undo.push(chats.watch(guard(run)))},
        /** Calls run({chat, id, time, data}) for each entry of this type that comes to the history of a chat, also of one that is not open. */
        onEntry(type, run) {own.undo.push(chats.onEntry(type,guard(run)))},
        /** Stores data in the history of a chat, as addEntry() of api.js does. The chat can be closed. */
        addEntry:chats.addEntry,
        /** Whether the user sees the chat in this window. */
        isShown:chats.isShown,
        /** Adds a row to the menu of each chat. draw(chat) returns {name, icon, run}, or nothing for no row. icon: a name from the icons for chats or as in addButton(). */
        addMenuRow(draw) {own.undo.push(chats.addMenuRow(guard(draw)))},
        /** Shows on the card of a chat what the extension does there: {word, stop: {title, run}}. Nothing takes it away. */
        mark(chat, activity) {
          if (!own.marks) {
            own.marks = new Set();
            own.undo.push(() => {
              for (const marked of own.marks) chats.mark(marked);
              own.marks = undefined;
            });
          }
          if (activity) own.marks.add(chat); else own.marks.delete(chat);
          chats.mark(chat,activity && {word:activity.word,stop:{title:activity.stop.title,run:guard(activity.stop.run)}});
        },
        /** ids: all chats where the extension waits for the user now. Their cards say "Needs you". */
        callUser(ids) {
          if (own.error || running.get(name) !== own) return;
          if (!own.calls) own.undo.push(() => {
            own.calls = undefined;
            tellCalls();
          });
          own.calls = ids;
          tellCalls();
        },
        /**
         * The projects of the sidebar: [{id, name, chats, place}]. chats: the IDs, also of those in projects inside it.
         * place: {machine, folder} of its new chats, as in describe(), or nothing while each chat chooses its folder.
         */
        projects:chats.projects,
        /** Starts a new chat in this project, or beside the projects without an ID. Returns the ID of the chat. */
        startIn:chats.startIn,
        /** Shows the chat to the user. Resolves when its history is there. */
        open:chats.open,
        /**
         * Sends a message of the user in Markdown, also to a chat that is not open. It wakes the agent. Fails when it did not
         * arrive. {stays, queued}: see write() in api.js.
         */
        write:chats.write
      }
    };
    if (extension.source) return guard(() => new Function('circus',`${extension.window}\n//# sourceURL=${FOLDER}${name}/index.js`)(circus))();
    load(own,circus).catch(error => fail(own,error));
  }
  async function load(own, circus) {
    const {default:run} = await import(new URL(own.extension.window,document.baseURI).href);
    // The user turned it off meanwhile.
    if (running.get(own.extension.name) === own) await run(circus);
  }
  /**
   * Waits until the page reaches the server. WSL without mirrored networking opens a port for Windows about a second after
   * the server listens, and a frame does not try a second time.
   */
  async function reach(address, goesOn) {
    for (const end = Date.now() + REACH_MS; goesOn(); await new Promise(resolve => setTimeout(resolve,PROBE_MS))) {
      const probe = new AbortController();
      try {
        // Any answer is enough. Its text does not matter, and it can be endless.
        await fetch(address,{mode:'no-cors',cache:'no-store',signal:probe.signal});
        probe.abort();
        return;
      } catch {
        if (Date.now() > end) throw new Error('The server of the extension started, but this window cannot reach it.');
      }
    }
  }
  function openServer(own, server, words, run) {
    const use = crypto.randomUUID(),{name} = own.extension;
    let known,isOpen = true;
    async function renew() {
      try {
        const address = await agents.openServer(name,server,words,use);
        if (!isOpen || address === known) return;
        await reach(address,() => isOpen);
        if (!isOpen) return;
        known = address;
        run(address);
      } catch (error) {
        if (!isOpen) return;
        known = undefined;
        run(undefined,error);
      }
    }
    const timer = setInterval(renew,RENEW_MS);
    function close() {
      if (!isOpen) return;
      isOpen = false;
      clearInterval(timer);
      agents.closeServer(use).catch(() => {});
    }
    own.undo.push(close);
    renew();
    return {close};
  }
  function sync() {
    for (const extension of halves()) {
      const own = running.get(extension.name),on = switches.isOn(extension.name);
      if (on && !own) start(extension);
      if (!on && own) {
        running.delete(extension.name);
        takeBack(own);
      }
    }
  }
  // An error in a button or in work that goes on later reaches nobody else.
  function watchErrors({filename,error = filename,reason = error}) {
    const text = filename || reason?.stack || '';
    for (const own of [...running.values()]) if (text.includes(folderOf(own.extension))) fail(own,reason);
  }
  window.addEventListener('error',watchErrors);
  window.addEventListener('unhandledrejection',watchErrors);

  bring();
  switches.watch(sync);
  // The packages of the machine come with the first answer of its host.
  agents?.watch?.(sync);
  sync();
  return {
    /** Calls run(value) for each value that the window half gives, and failed(error) when it stops. Returns the way back. */
    follow(name, {run,failed}) {
      // The switch can reach a chat before the window.
      sync();
      const follower = {name,run,failed},own = running.get(name);
      followers.add(follower);
      if (own?.error) failed(own.error);
      else if (own?.given !== undefined) run(own.given);
      return () => followers.delete(follower);
    }
  };
};
