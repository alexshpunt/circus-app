// The Inbox: the questions of all chats without an answer, in place of the chat. The sidebar has the list. Each
// question opens in the chat that asked it, so the side panel next to it has the files and the work of that agent.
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
  const page = circus.addPage({title:'Inbox',rows,choose,takeEscape,opened:() => paint(true),besidePanel:true});
  const {view,head} = page;
  const mark = create('span',{className:'ask-mark'}),name = create('h1'),time = create('small');
  const toChat = button('minibtn','',() => goTo(question()),'Go to the chat');
  toChat.append(drawing(kit.goto),create('span',{textContent:'Go to the chat'}));
  const steps = create('div',{className:'ask-steps'}),bar = create('div',{className:'review-bar'},steps),body = create('div',{className:'ask-body'});
  const main = button('mainbtn','',forward),end = create('div',{className:'ask-end'});
  head.append(mark,name,time,toChat);
  view.classList.add('ask-user-tab','ask-inbox');
  view.append(bar,body);
  let form,drawn;

  const groups = () => getStore()?.groups() ?? [];
  /** The question on this page. While the chat of the next one loads, there is none. */
  function question() {
    const one = getStore()?.shown.get();
    return one?.chat === circus.chat.id ? one : undefined;
  }
  const group = () => question()?.group;
  const context = () => question() && contexts.hasContext(question()) ? contexts.viewOf(question(),'inbox') : undefined;

  // The page closes when the chat is there.
  const goTo = one => getStore().goTo(one);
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
    return {buttons:rowButtons(one),id,name:plain(first.prompt),about,chat,state:hasFailed ? 'failed' : store.calls(one) ? 'needs' : undefined,title:plain(first.prompt) + '\n' + about,chosen:one === store.shown.get()?.group,
      search:one.questions.flatMap(({prompt,options = [],urgent,now}) => [prompt,urgent,now,...options.flatMap(({label,about}) => [label,about])]).filter(Boolean).join(' '),
      word:hasFailed ? 'Failed' : store.isSending(one) ? 'Sending…' : number > 1 ? number + ' questions' : ''};
  }
  function rows() {
    const levels = getStore()?.levels ?? [];
    return {searches:'Search the Inbox…',groups:levels.map((name,level) => ({name,level,own:groups().filter(one => one.level === level)})).filter(({own}) => own.length)
      .map(({name,level,own}) => ({buttons:groupButtons(own),buttonsOf:ids => groupButtons(own.filter(({id}) => ids.includes(id))),name,look:LOOKS[level],note:own.length,rows:own.map(rowOf)}))};
  }
  function choose(key) {
    getStore()?.shown.choose(key);
    // Before the page opens, opened() does the rest.
    if (!page.isOpen()) return;
    paint(true);
    if (page.isOpen()) view.focus({preventScroll:true});
  }
  /** The chat that asked is not loaded yet. */
  function drawWait() {
    drawn = undefined;
    bar.hidden = true;
    toChat.hidden = true;
    time.textContent = time.title = '';
    body.replaceChildren(create('div',{className:'card-empty',textContent:'Opening the chat…'}));
  }

  function drawQuestion(own) {
    form = createForm(own,{kit,openLink:target => contexts.openFile(own,target),store:getStore(),actions:[main],shelf:contexts.shelfOf(own,comment => context().reveal(comment))});
    const answer = create('div',{className:'ask-answer'},form.box,end);
    body.replaceChildren(contexts.hasContext(own) ? contexts.split(own,'inbox',answer,getStore().shown.size) : answer);
  }
  /** isChosen: the user asked for this question, so it gets the focus. */
  function paint(isChosen = false) {
    const store = getStore();
    if (!store) return;
    const own = store.shown.get();
    // The button of the Inbox goes away with the last question, and the user goes back to the chat.
    if (!own) return page.close();
    const isHere = page.moveTo(own.chat,!isChosen),chat = store.describe(own.chat);
    // The page is in the other chat now.
    if (!page.isOpen()) return;
    page.update();
    mark.innerHTML = chat?.icon ?? '';
    name.textContent = chat?.name ?? '';
    if (!isHere) return drawWait();
    toChat.hidden = false;
    bar.hidden = own.group.questions.length < 2;
    if (drawn !== own) {
      drawn = own;
      drawQuestion(own);
      // The button of the last question had the focus and is gone.
      if (document.activeElement === document.body) view.focus({preventScroll:true});
    }
    // The files need their place on the page.
    if (context() && !context().page()) context().show();
    const isSending = store.isSending(own.group),next = nextOpen(store,own),wait = waitText(store,own.group),fault = store.faultOf(own.group);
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
  return {paint() {if (page.isOpen()) paint()}};
};
