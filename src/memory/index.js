// The memory in one chat: the tab of the side panel and the rows in the answers.
const createClient = require('memory/client');
const createPlaces = require('memory/places');
const createView = require('memory/view');
const createNotes = require('memory/notes');
const addRecallNotes = require('memory/recall-notes');
const createSettingsRecord = require('memory/settings-record');

/**
 * shared: an object that all chats of the window have in common. source(isOwn): where this chat has its memory, {key, ask, watch}, see
 * memory/client.js. isOwn: that of this computer, also for a chat on another one, as in chatOf(by, isOwn). chat(): {agent, session, projects, isFar, isClown, allProjects()}. projects: those around the chat, the
 * nearest first, {id, name, icon, isPrivate} with the ID of Circus Core.
 * openSettings(): opens Settings → Memory.
 * entries: createAnswerEntries() of the chat. repaint(): draws the answers again. isHidden(): the user does not see this chat.
 * For the other needs see memory/view.js, memory/page.js and memory/notes.js.
 */
module.exports = function startMemory({shared,source,chat,openSettings,entries,repaint,isHidden,...needs}) {
  document.head.append(Object.assign(document.createElement('style'),{textContent:require('memory/styles')}));
  const {clients,chats} = shared.memory ??= {clients:new Map(),chats:new Set()},listeners = new Set(),made = new Set();
  let client,leave,isLate = false;
  function clientOf({key,...place}) {
    if (!clients.has(key)) {
      clients.set(key,createClient(place));
      made.add(key);
    }
    return clients.get(key);
  }
  // The user can choose another machine before the first message.
  function connect() {
    const next = clientOf(source());
    if (client === next) return;
    leave?.();
    client = next;
    leave = client.subscribe(changed);
  }
  function changed() {
    // A chat behind another one draws when it comes to the front.
    if (isHidden()) return void (isLate = true);
    isLate = false;
    notes.update();
    for (const listener of listeners) listener();
  }
  const current = () => client,places = createPlaces({chat,client:current,icon:needs.icon});
  const notes = createNotes({...needs,entries,client:current,places,show:number => view.show(number)});
  addRecallNotes({...needs,entries,show:number => view.show(number),openSettings});
  connect();
  chats.add(connect);
  const view = createView({...needs,chat,client:current,places,subscribe:listener => listeners.add(listener),showHere(number) {
    if (!notes.showHere(number)) needs.toast('This place is not in the loaded part of the chat');
  }});
  window.addEventListener('pagehide',() => {
    leave();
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
    /** parts: {box, main, settingsStep}, see memory/settings-record.js. */
    inSettings:parts => createSettingsRecord({...needs,...parts,find:() => clientOf(source(true)),chatOf:by => needs.chatOf(by,true),
      chat:() => ({projects:chat().allProjects(),allProjects:chat().allProjects})}),
    /** The chat got its session, another machine or another project. */
    moved() {
      connect();
      changed();
    },
    comeToFront() {
      if (isLate) changed();
    }
  };
};
