// The half in the window: it reads the questions of all chats, and its button next to Circus shows how many have no answer.
// Without them there is no button. The button opens the Inbox: a list in the sidebar.
const createStore = require('./store');
const createInbox = require('./list');

module.exports = function startInbox({addButton,addList,toChats,chats,storage}) {
  const button = addButton({name:'Inbox',icon:'inbox',press:() => inbox.open()});
  const store = createStore({chats,storage,changed:show}),inbox = addList(createInbox(store));
  function show() {
    const groups = store.groups(),[urgent,waits,later] = store.levels.map((_,level) => groups.filter(group => group.level === level).length);
    const parts = [urgent && `${urgent} urgent`,waits && `${waits} ${waits === 1 ? 'waits' : 'wait'} for you`,later && `${later} when you have time`].filter(Boolean);
    button.update({count:groups.length,title:'Inbox: ' + parts.join(', '),tone:urgent ? 'urgent' : groups.some(store.calls) ? 'calls' : undefined,hidden:!groups.length});
    if (groups.length) inbox.update();
    else inbox.close();
    // A background question calls too: the agent works on, and its next steps move the question out of sight.
    chats.callUser(groups.filter(store.calls).map(({chat}) => chat));
    toChats(store);
  }
  show();
  store.read();
};
