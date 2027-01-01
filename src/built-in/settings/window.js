// Does what `circus settings` in core.ts asks for, because most settings are in the storage of the window. The command writes an
// entry into the history of its chat, and one window answers with a second entry.
const REQUEST = 'settings-request',ANSWER = 'settings-answer',UNDONE = 'settings-undone';
// The command stops to wait long before that. A later request is an old one that the host told again.
const LATE_MS = 30_000;
// Of several windows, the one that shows the chat takes the request.
const YIELD_MS = 300;
// Without this extension the change would have no Undo, so only the user turns it off.
const OWN = 'extension.settings';

module.exports = function changeSettings({settings,chats,locks,toChats}) {
  async function answer({action,name,value}) {
    try {
      if (name === OWN) throw new Error('Only the user can turn this extension off, in Settings → Extensions.');
      return action === 'set' ? {changed:await settings.change(name,value)} : {settings:settings.list(name).filter(({name}) => name !== OWN)};
    } catch (error) {
      return {error:error.message,hint:error.hint};
    }
  }
  chats.onEntry(REQUEST,async ({chat,time,data}) => {
    if (Date.now() - time > LATE_MS) return;
    if (!chats.isShown(chat)) await new Promise(resolve => setTimeout(resolve,YIELD_MS));
    locks.request(`circus.settings.${data.id}`,{ifAvailable:true},async lock => {
      if (!lock) return;
      await chats.addEntry(chat,ANSWER,{id:data.id,...await answer(data)}).catch(error => console.warn('The agent did not hear of the settings:',error));
      // Another window could still ask for the lock.
      await new Promise(resolve => setTimeout(resolve,LATE_MS));
    });
  });
  toChats({async undo(chat, {id,changed}) {
    await settings.change(changed.name,changed.from);
    await chats.addEntry(chat,UNDONE,{id});
  }});
};
