// Runs the half of an extension that a window has once, next to the sidebar. It knows all chats, also those that are not
// open. `circus.window` in package.json names its script. The other half runs in each chat, see index.js.
const FOLDER = '/extension-windows/';
// What an extension keeps on this computer, by its own names.
const storageKey = (extension, name) => `circus.extension.${extension}/${name}`;

/**
 * builtIn: [{name, title, source, window, instructions}], see bundle.mjs. switches: see switches.js. agents: the link to
 * the agent hosts, or nothing. addButton, openPage(name, id), chats: what the sidebar gives, see sidebar/extensions.js.
 */
module.exports = function createWindowHalves({builtIn,switches,agents,addButton,openPage,chats}) {
  const running = new Map(),followers = new Set();
  const halves = builtIn.filter(({window}) => window);

  const tellCalls = () => chats.callUser([...running.values()].flatMap(({calls = []}) => calls));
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
       * Adds a button next to the name Circus. icon: an SVG path of 16 × 16. Returns {update({count, title, tone, hidden})}.
       * tone: "calls" or "urgent". hidden: true while the button has nothing to show.
       */
      addButton({name,icon,press}) {
        const button = addButton({name,icon,press:guard(press)});
        own.undo.push(button.remove);
        return {update:button.update};
      },
      /** Opens the page of the extension in the chat in use, see addPage() in api.js. id: goes to its choose(). */
      openPage:id => openPage(name,id),
      /** Plain data on this computer, by a name. It outlives a restart. Undefined removes it. */
      storage:{
        get(key) {
          try { return JSON.parse(localStorage.getItem(storageKey(name,key))) ?? undefined; } catch { return undefined; }
        },
        set(key, value) {
          try {
            if (value === undefined) localStorage.removeItem(storageKey(name,key));
            else localStorage.setItem(storageKey(name,key),JSON.stringify(value));
          } catch {}
        }
      },
      /** Gives a value to the half in each chat, also to those that open later. See fromWindow() in api.js. */
      toChats(value) {
        // Work from before the switch can end later, and must not take the place of the new state.
        if (own.error || running.get(name) !== own) return;
        own.given = value;
        for (const follower of [...followers]) if (follower.name === name) follower.run(value);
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
         * the user is not there. ids: only these chats. The last message can be unfinished.
         */
        findBlocks:(language, run, ids) => chats.findBlocks(language,guard(run),ids),
        /** Calls run(ids) at most once in a second, after something happened in these chats or a chat left the list. */
        watch(run) {own.undo.push(chats.watch(guard(run)))},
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
        /** Shows the chat to the user. Resolves when its history is there. */
        open:chats.open,
        /** Sends a message of the user in Markdown, also to a chat that is not open. It wakes the agent. Fails when it did not arrive. */
        write:chats.write
      }
    };
    guard(() => new Function('circus',`${extension.window}\n//# sourceURL=${FOLDER}${name}/index.js`)(circus))();
  }
  function sync() {
    for (const extension of halves) {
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
    for (const own of [...running.values()]) if (text.includes(`${FOLDER}${own.extension.name}/`)) fail(own,reason);
  }
  window.addEventListener('error',watchErrors);
  window.addEventListener('unhandledrejection',watchErrors);

  agents?.bring(builtIn.filter(({instructions,files}) => instructions || files).map(({name,instructions,files}) => ({name,instructions,files})));
  switches.watch(sync);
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
