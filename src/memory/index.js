// The memory in one chat: the tab of the side panel and the rows in the answers.
const createClient = require('memory/client');
const createPlaces = require('memory/places');
const createView = require('memory/view');
const createNotes = require('memory/notes');
const addRecallNotes = require('memory/recall-notes');

/**
 * shared: an object that all chats of the window have in common. source(): where this chat has its memory, {key, ask, watch}, see
 * memory/client.js. chat(): {agent, session, projects, isFar, isClown, allProjects(), clownIcon(id)}. projects: those around the chat, the
 * nearest first, {id, name, icon, isPrivate} with the ID of Circus Core. clownIcon(id): HTML, or nothing for a deleted clown.
 * access: who reads the personal part. here(): {by, isOwn, name, canChange} for this chat, where `by` is the name of the project that
 * gives it, and isOwn says that it is the nearest one. allowHere(isOn), openSettings(), watch(run).
 * entries: createAnswerEntries() of the chat. repaint(): draws the answers again. isHidden(): the user does not see this chat.
 * For the other needs see memory/view.js, memory/page.js and memory/notes.js.
 */
module.exports = function startMemory({shared,source,chat,access,entries,repaint,isHidden,...needs}) {
  document.head.append(Object.assign(document.createElement('style'),{textContent:require('memory/styles')}));
  const {clients,chats} = shared.memory ??= {clients:new Map(),chats:new Set()},listeners = new Set(),made = new Set();
  let client,leave,isLate = false;
  // The user can choose another machine before the first message.
  function connect() {
    const {key,...place} = source();
    if (!clients.has(key)) {
      clients.set(key,createClient(place));
      made.add(key);
    }
    if (client === clients.get(key)) return;
    leave?.();
    client = clients.get(key);
    leave = client.subscribe(changed);
  }
  function changed() {
    // A chat behind another one draws when it comes to the front.
    if (isHidden()) return void (isLate = true);
    isLate = false;
    notes.update();
    for (const listener of listeners) listener();
  }
  const current = () => client,places = createPlaces({chat,client:current,readsPersonal:() => !!access.here().by,icon:needs.icon});
  const notes = createNotes({...needs,entries,client:current,places,show:number => view.show(number)});
  addRecallNotes({...needs,entries,show:number => view.show(number),openSettings:access.openSettings});
  connect();
  chats.add(connect);
  const view = createView({...needs,chat,client:current,places,access,subscribe:listener => listeners.add(listener),showHere(number) {
    if (!notes.showHere(number)) needs.toast('This place is not in the loaded part of the chat');
  }});
  const unwatch = access.watch(changed);
  window.addEventListener('pagehide',() => {
    leave();
    unwatch();
    chats.delete(connect);
    // The code of a closed chat stops, so another chat makes a new client.
    for (const key of made) {
      clients.get(key).stop();
      clients.delete(key);
    }
    if (made.size) for (const run of chats) run();
  });
  // The other parts of the page start after this one.
  setTimeout(() => {
    if (entries.hasNew()) repaint();
    changed();
  });
  return {
    show:view.show,
    /** The chat got its session, another machine, another project or another permission. */
    moved() {
      connect();
      changed();
    },
    comeToFront() {
      if (isLate) changed();
    }
  };
};
