// The half in the window: it reads the questions of all chats, and its button next to Circus shows how many are open.
// Without open questions there is no button.
const createStore = require('./store');

module.exports = function startInbox({addButton,openPage,toChats,chats,storage}) {
  const button = addButton({name:'Inbox',icon:'inbox',press:() => openPage()});
  const store = createStore({chats,storage,changed:show});
  function show() {
    const groups = store.groups(),[urgent,waits,later] = store.levels.map((_,level) => groups.filter(group => group.level === level).length);
    const parts = [urgent && `${urgent} urgent`,waits && `${waits} ${waits === 1 ? 'waits' : 'wait'} for you`,later && `${later} when you have time`].filter(Boolean);
    button.update({count:groups.length,title:'Inbox: ' + parts.join(', '),tone:urgent ? 'urgent' : waits ? 'calls' : undefined,hidden:!groups.length});
    // The agent works on while a question waits until the user has time.
    chats.callUser(groups.filter(({level}) => level < 2).map(({chat}) => chat));
    toChats(store);
  }
  show();
  store.read();
};
