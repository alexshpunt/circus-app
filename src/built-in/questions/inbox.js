// The Inbox: the open questions of all chats, in place of the chats. The sidebar has the list.
const {create,button} = require('./dom');
const {createForm,answerByKeys,createFault,sendText,drawSteps} = require('./form');
const {isAnswered} = require('./text');

const LOOKS = [
  {icon:'M8 1.75 15 14H1ZM8 6v4M8 12v.2',color:'Coral',tint:true},
  {icon:'M2 2.5h12V11H7.5l-3 3v-3H2Z',color:'Amber',tint:true},
  {icon:'M8 1.75a6.25 6.25 0 1 0 0 12.5a6.25 6.25 0 0 0 0-12.5M8 4.5V8l2.5 1.5',color:'Teal',tint:true}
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
  const page = circus.addPage({title:'Inbox',rows,choose,takeEscape});
  const {view,head} = page;
  const mark = create('span',{className:'ask-mark'}),name = create('h1'),time = create('small');
  const toChat = button('minibtn','Go to the chat',() => {
    const {chat} = group();
    page.close();
    getStore().openChat(chat);
  });
  const steps = create('div',{className:'ask-steps'}),bar = create('div',{className:'review-bar'},steps),body = create('div',{className:'ask-body'});
  const main = button('mainbtn','',forward),part = button('minibtn','',() => contexts.send(group())),end = create('div',{className:'ask-end'});
  main.title = 'Enter';
  head.append(mark,name,time,toChat);
  view.classList.add('ask-user-tab','ask-inbox');
  view.append(bar,body);
  const size = {value:0};
  let current,currentGroup,form,drawn,order = [];

  const groups = () => getStore()?.groups() ?? [];
  const question = () => getStore()?.find(current),group = () => question()?.group;
  const isOpen = one => !isAnswered(getStore().answerOf(one));
  const context = () => question() && contexts.hasContext(question()) ? contexts.viewOf(question(),'inbox') : undefined;
  /** The open questions of the group after this one, then those before it. */
  function others() {
    const all = group().questions,at = all.indexOf(question());
    return [...all.slice(at + 1),...all.slice(0,at)].filter(isOpen);
  }

  function rowOf(one) {
    const store = getStore(),{id,chat,level,questions:[first]} = one,number = one.questions.length;
    const about = [store.describe(chat)?.name,first.urgent ?? (first.now && 'for now: ' + first.now)].filter(Boolean).join(' · ');
    const hasFailed = store.faultOf(one) !== undefined;
    return {id,name:first.prompt,about,chat,state:hasFailed ? 'failed' : level === 2 ? undefined : 'needs',title:first.prompt + '\n' + about,chosen:one === group(),
      word:hasFailed ? 'Failed' : store.isSending(one) ? 'Sending…' : number > 1 ? number + ' questions' : ''};
  }
  function rows() {
    const levels = getStore()?.levels ?? [];
    return {empty:'No open questions',groups:levels.map((name,level) => ({name,level,own:groups().filter(one => one.level === level)})).filter(({own}) => own.length)
      .map(({name,level,own}) => ({name,look:LOOKS[level],note:own.length,rows:own.map(rowOf)}))};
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
    form = createForm(own,{kit,store:getStore(),actions:[main,part],shelf:contexts.shelfOf(own,comment => context().reveal(comment))});
    const answer = create('div',{className:'ask-answer'},form.box,end);
    body.replaceChildren(contexts.hasContext(own) ? contexts.split(own,'inbox',answer,size) : answer);
  }
  function drawEmpty() {
    body.replaceChildren(create('div',{className:'ask-empty'},create('strong',{textContent:'No open questions'}),create('span',{textContent:'When an agent asks you something, it appears here.'})));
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
    page.update();
    const own = question();
    for (const node of [mark,name,time,toChat]) node.hidden = !own;
    bar.hidden = !own || own.group.questions.length < 2;
    if (drawn !== own || !body.childElementCount) {
      drawn = own;
      if (own) drawQuestion(own);
      else drawEmpty();
      // The button of the last question had the focus and is gone.
      if (page.isOpen() && document.activeElement === document.body) view.focus({preventScroll:true});
    }
    if (!own) return;
    // The files need their place on the page.
    if (page.isOpen() && context() && !context().page()) context().show();
    const chat = store.describe(own.chat),isSending = store.isSending(own.group),left = others(),fault = store.faultOf(own.group);
    mark.innerHTML = chat?.icon ?? '';
    name.textContent = chat?.name ?? '';
    time.textContent = timeText(own.at);
    form.paint();
    main.textContent = left.length && !isSending ? 'Next' : sendText(store,own.group);
    main.disabled = isSending || !left.length && !store.count(own.group);
    part.hidden = isSending || !left.length || !store.count(own.group);
    part.textContent = sendText(store,own.group);
    end.replaceChildren(...fault ? [createFault(fault,() => contexts.send(own.group))] : []);
    steps.replaceChildren(...bar.hidden ? [] : drawSteps(kit,store,own.group.questions,own,choose));
  }
  function forward() {
    if (!question() || main.disabled) return;
    const [next] = others();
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
  answerByKeys(view,{store:getStore,current:question,form:() => form,forward,step});
  return {paint:() => {if (page.isOpen()) paint()}};
};
