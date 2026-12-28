// The Inbox: the questions of all chats without an answer, in place of the chat. The sidebar has the list, and the side panel stays.
const {create,button,drawing} = require('./dom');
const {plain} = require('./text');
const {createForm,answerByKeys,createFault,sendText,waitText,nextOpen,drawSteps} = require('./form');

const LOOKS = [
  {icon:'Warning',color:'Coral'},
  {icon:'Chat',color:'Amber'},
  {icon:'Clock',color:'Teal'}
];
const isToday = date => date.toDateString() === new Date().toDateString();
/** at: a date, or the time of a sample. */
function timeText(at) {
  const date = new Date(at ?? NaN);
  if (Number.isNaN(date.getTime())) return String(at ?? '').slice(0,5);
  return date.toLocaleString([],{...isToday(date) ? {} : {day:'numeric',month:'short'},hour:'2-digit',minute:'2-digit'});
}

module.exports = function createInbox(circus, {getStore,contexts}) {
  const {kit} = circus;
  const page = circus.addPage({title:'Inbox',rows,choose,takeEscape,besidePanel:true});
  const {view,head} = page;
  const mark = create('span',{className:'ask-mark'}),name = create('h1'),time = create('small');
  const toChat = button('minibtn','',() => goTo(question()),'Go to the chat');
  toChat.append(drawing(kit.goto),create('span',{textContent:'Go to the chat'}));
  const steps = create('div',{className:'ask-steps'}),bar = create('div',{className:'review-bar'},steps),body = create('div',{className:'ask-body'});
  const main = button('mainbtn','',forward),end = create('div',{className:'ask-end'});
  head.append(mark,name,time,toChat);
  view.classList.add('ask-user-tab','ask-inbox');
  view.append(bar,body);
  const size = {value:0};
  let current,currentGroup,form,drawn,order = [];

  const groups = () => getStore()?.groups() ?? [];
  const question = () => groups().flatMap(({questions}) => questions).find(({key}) => key === current),group = () => question()?.group;
  const context = () => question() && contexts.hasContext(question()) ? contexts.viewOf(question(),'inbox') : undefined;

  function goTo(one) {
    page.close();
    getStore().goTo(one);
  }
  function close(one) {
    return {text:'Closed ' + plain(one.questions[0].prompt),restore:getStore().clearGroups([one])};
  }
  function clear(all) {
    return {text:`Cleared ${all.length} from the Inbox`,restore:getStore().clearGroups(all)};
  }
  const rowButtons = one => [{icon:'goto',name:'Go to the chat',run:() => goTo(one.questions[0])},
    ...getStore().isSending(one) ? [] : [{icon:'park',name:'Close. The question stays in the chat',run:() => close(one)}]];
  function groupButtons(own) {
    const free = own.filter(one => !getStore().isSending(one));
    return free.length ? [{icon:'clear',name:`Clear all ${free.length}. The questions stay in the chats`,run:() => clear(free)}] : [];
  }
  function rowOf(one) {
    const store = getStore(),{id,chat,questions:[first]} = one,number = one.questions.length;
    const about = [store.describe(chat)?.name,first.urgent ?? (first.now && 'for now: ' + first.now)].filter(Boolean).join(' · ');
    const hasFailed = store.faultOf(one) !== undefined;
    return {buttons:rowButtons(one),id,name:plain(first.prompt),about,chat,state:hasFailed ? 'failed' : store.calls(one) ? 'needs' : undefined,title:plain(first.prompt) + '\n' + about,chosen:one === group(),
      search:one.questions.flatMap(({prompt,options = [],urgent,now}) => [prompt,urgent,now,...options.flatMap(({label,about}) => [label,about])]).filter(Boolean).join(' '),
      word:hasFailed ? 'Failed' : store.isSending(one) ? 'Sending…' : number > 1 ? number + ' questions' : ''};
  }
  function rows() {
    const levels = getStore()?.levels ?? [];
    return {searches:'Search the Inbox…',groups:levels.map((name,level) => ({name,level,own:groups().filter(one => one.level === level)})).filter(({own}) => own.length)
      .map(({name,level,own}) => ({buttons:groupButtons(own),buttonsOf:ids => groupButtons(own.filter(({id}) => ids.includes(id))),name,look:LOOKS[level],note:own.length,rows:own.map(rowOf)}))};
  }
  function choose(key) {
    if (key || !question()) current = key ?? groups()[0]?.id;
    // The page opens after the choice.
    requestAnimationFrame(() => {
      if (!page.isOpen()) return;
      paint();
      view.focus({preventScroll:true});
    });
  }

  function drawQuestion(own) {
    form = createForm(own,{kit,openLink:target => contexts.openFile(own,target),store:getStore(),place:getStore().describe(own.chat)?.place,actions:[main],shelf:contexts.shelfOf(own,comment => context().reveal(comment))});
    const answer = create('div',{className:'ask-answer'},form.box,end);
    body.replaceChildren(contexts.hasContext(own) ? contexts.split(own,'inbox',answer,size) : answer);
  }
  function paint() {
    const store = getStore();
    if (!store) return;
    // The next question takes the place of one that is over.
    if (!question()) {
      const ids = groups().map(({id}) => id);
      current = order.slice(order.indexOf(currentGroup) + 1).find(id => ids.includes(id)) ?? ids.at(-1);
    }
    currentGroup = group()?.id;
    order = groups().map(({id}) => id);
    const own = question();
    // The button of the Inbox goes away with the last question, and the user goes back to the chat.
    if (!own) return page.close();
    page.update();
    bar.hidden = own.group.questions.length < 2;
    if (drawn !== own) {
      drawn = own;
      drawQuestion(own);
      // The button of the last question had the focus and is gone.
      if (page.isOpen() && document.activeElement === document.body) view.focus({preventScroll:true});
    }
    // The files need their place on the page.
    if (page.isOpen() && context() && !context().page()) context().show();
    const chat = store.describe(own.chat),isSending = store.isSending(own.group),next = nextOpen(store,own),wait = waitText(store,own.group),fault = store.faultOf(own.group);
    mark.innerHTML = chat?.icon ?? '';
    name.textContent = chat?.name ?? '';
    time.textContent = time.title = timeText(own.at);
    form.paint();
    main.textContent = next && !isSending ? 'Next' : sendText(store,own.group);
    main.title = next ? 'Enter' : wait || 'Enter or Ctrl+Enter';
    main.disabled = isSending || !next && !!wait;
    end.replaceChildren(...fault ? [createFault(fault,() => contexts.send(own.group))] : []);
    steps.replaceChildren(...bar.hidden ? [] : drawSteps(kit,store,own.group.questions,own,choose));
  }
  function forward() {
    if (!question() || main.disabled) return;
    const next = nextOpen(getStore(),question());
    if (next) choose(next.key);
    else contexts.send(group());
  }
  function step(by) {
    const all = group()?.questions ?? [],next = all[all.indexOf(question()) + by];
    if (next) choose(next.key);
  }
  function takeEscape() {
    // A comment or a drawing takes the key first.
    if (context()?.isBusy()) return true;
    if (!document.activeElement.closest('.ask-inbox textarea')) return false;
    view.focus({preventScroll:true});
    return true;
  }
  contexts.readByKeys(view,context);
  answerByKeys(view,{store:getStore,current:question,form:() => form,forward,send:forward,step});
  return {paint:() => {if (page.isOpen()) paint()}};
};
