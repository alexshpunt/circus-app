// The rows of the Inbox: the questions of all chats without an answer. A row leads to its question in the chat that asked it.
const {plain} = require('./text');

const LOOKS = [
  {icon:'Warning',color:'Coral'},
  {icon:'Chat',color:'Amber'},
  {icon:'Clock',color:'Teal'}
];

/** store: see store.js. Returns {title, rows(), choose(id)} for addList() of the window half. */
module.exports = function createInbox(store) {
  function close(one) {
    return {text:'Closed ' + plain(one.questions[0].prompt),restore:store.clearGroups([one])};
  }
  function clear(all) {
    return {text:`Cleared ${all.length} from the Inbox`,restore:store.clearGroups(all)};
  }
  const isFree = one => !one.questions.some(store.isSending);
  /** Where the row leads. */
  const firstOf = one => store.leftOf(one)[0] ?? one.questions[0];
  const rowButtons = one => !isFree(one) ? [] : [{icon:'park',name:'Close. The question stays in the chat',run:() => close(one)}];
  function groupButtons(own) {
    const free = own.filter(isFree);
    return free.length ? [{icon:'clear',name:`Clear all ${free.length}. The questions stay in the chats`,run:() => clear(free)}] : [];
  }
  function rowOf(one) {
    const {id,chat} = one,first = firstOf(one),number = store.leftOf(one).length;
    const about = [store.describe(chat)?.name,first.urgent ?? (first.now && 'for now: ' + first.now)].filter(Boolean).join(' · ');
    const hasFailed = one.questions.some(question => store.faultOf(question) !== undefined);
    return {buttons:rowButtons(one),id,name:plain(first.prompt),about,chat,state:hasFailed ? 'failed' : store.calls(one) ? 'needs' : undefined,title:plain(first.prompt) + '\n' + about,
      search:one.questions.flatMap(({prompt,options = [],urgent,now}) => [prompt,urgent,now,...options.flatMap(({label,about}) => [label,about])]).filter(Boolean).join(' '),
      word:hasFailed ? 'Failed' : !number ? 'Sending…' : number > 1 ? number + ' questions' : ''};
  }
  return {
    title:'Inbox',
    rows() {
      const levels = store.levels.map((name,level) => ({name,level,own:store.groups().filter(one => one.level === level)})).filter(({own}) => own.length);
      return {searches:'Search the Inbox…',groups:levels.map(({name,level,own}) => ({
        buttons:groupButtons(own),buttonsOf:ids => groupButtons(own.filter(({id}) => ids.includes(id))),name,look:LOOKS[level],note:own.length,rows:own.map(rowOf)
      }))};
    },
    choose(id) {
      const group = store.groups().find(one => one.id === id);
      // A chat that is gone takes its questions out of the list by itself.
      if (group) store.goTo(firstOf(group)).catch(() => {});
    }
  };
};
