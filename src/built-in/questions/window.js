// The half in the window: it reads the questions of all chats, and its button next to Circus shows how many have no answer.
// Without them there is no button. The button opens the Inbox: a list in the sidebar.
const createStore = require('./store');
const createInbox = require('./list');
const {isAnswered} = require('./text');

module.exports = function startInbox({addButton,addList,toChats,chats,storage}) {
  const button = addButton({name:'Inbox',icon:'inbox',press:() => inbox.open()});
  const store = createStore({chats,storage,changed:show,wayFrom}),inbox = addList(createInbox(store));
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
  /**
   * With an open Inbox, an answer leads to the next question of its row, then to the next row, and from the last one to
   * the first. Undefined when there is no other. The way ends when the user went somewhere else before the answer arrived.
   * questions: all whose answers go now.
   */
  function wayFrom(question, questions) {
    if (!inbox.isOpen()) return;
    const given = new Set(questions.map(({key}) => key)),leftOf = group => store.leftOf(group).filter(({key}) => !given.has(key));
    const row = store.groups().find(group => group.questions.includes(question)),own = new Set(row.questions.map(({key}) => key));
    const ids = inbox.ids(),at = ids.indexOf(row.id),chosen = inbox.chosen();
    function findNext() {
      const free = new Map(store.groups().filter(group => leftOf(group).length).map(group => [group.id,group]));
      // The row gets another ID when the answer to its first question went.
      const rest = [...free.values()].find(group => group.questions.some(({key}) => own.has(key)));
      // Those that the search hides come last.
      return rest ?? free.get([...ids.slice(at + 1),...ids.slice(0,Math.max(at,0)),...free.keys()].find(id => free.has(id)));
    }
    if (!findNext()) return;
    return () => {
      const next = findNext();
      if (!next || !inbox.isOpen() || inbox.chosen() !== chosen || !chats.isShown(question.chat)) return;
      const left = leftOf(next);
      store.goTo(left.find(one => !isAnswered(store.answerOf(one))) ?? left[0],{starts:true}).catch(() => {});
      inbox.mark(next.id);
    };
  }
  show();
  store.read();
};
