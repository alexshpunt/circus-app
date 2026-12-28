// The tab Questions: one question with its context, or all questions of the chat, also those that are over.
const {create,button,drawing} = require('./dom');
const {createForm,leadOf,answerByKeys,createFault,sendText,waitText,nextOpen,drawSteps} = require('./form');
const {isAnswered,toRow} = require('./text');

const ALL = 'all',UNANSWERED = 'No answer',ANSWERED = 'Answered';

/** reveal(key): shows a question in the chat. Returns {paint(), show(key, act), drawEntry(box)}. */
module.exports = function createTab(circus, {getStore,contexts,reveal}) {
  const {kit,chat} = circus;
  const tab = circus.addTab({name:'Questions',icon:'prompt',open:() => show()}),{box} = tab;
  const size = {value:0};
  // The way back of each list that the user cleared, until they go to another view of the tab.
  const undo = new Map();
  let current = ALL,form,drawn;

  const groups = () => getStore()?.groupsOf(chat.id) ?? [],closed = () => getStore()?.listOf(chat.id) ?? [];
  const closedIn = name => closed().filter(({answer}) => (answer === getStore().noAnswer) === (name === UNANSWERED));
  const questions = () => groups().flatMap(({questions}) => questions),question = () => questions().find(({key}) => key === current);
  const open = () => questions().filter(one => !isAnswered(getStore().answerOf(one)) && !getStore().isSending(one.group));
  const context = () => question() && contexts.hasContext(question()) ? contexts.viewOf(question(),'tab') : undefined;

  const all = button('','All',() => show(current === ALL ? open()[0]?.key : ALL));
  const steps = create('div',{className:'ask-steps'}),body = create('div',{className:'ask-body'}),end = create('div',{className:'ask-end'});
  const next = button('mainbtn','Next',forward);
  box.classList.add('ask-user-tab');
  box.append(create('div',{className:'review-bar'},all,steps),body,end);

  const heading = (text, ...actions) => create('div',{className:'ask-group'},create('strong',{textContent:text}),...actions);
  function rowOf(mark, {prompt}, facts, press) {
    const row = button('view-row ask-row','',press);
    row.append(leadOf(kit,mark),create('span',{textContent:prompt}),create('small',{textContent:facts}));
    return row;
  }
  function openRow(one, number) {
    const store = getStore(),answer = store.answerOf(one),isDone = isAnswered(answer),isSending = store.isSending(one.group);
    const parts = [store.wordsOf(one),...answer.files.map(kit.fileName),answer.comments.length && `${answer.comments.length} on the context`].filter(Boolean);
    const facts = isSending ? 'Sending…' : isDone ? [...parts,'not sent'].join(' · ') : one.urgent ?? (one.now ? 'for now: ' + one.now : 'No answer');
    const row = rowOf(answer.skip ? '–' : isDone ? 'tick' : String(number),one,facts,() => show(one.key));
    row.disabled = isSending;
    return row;
  }
  function closedRow({question,answer}) {
    const row = rowOf(answer.startsWith('Not needed') ? '–' : 'tick',question,toRow(answer),() => reveal(question.key));
    row.title = 'Show in the chat';
    return row;
  }
  function unansweredRow({question}) {
    const words = getStore().wordsOf(question);
    return rowOf('–',question,words ? words + ' · not sent' : 'Answer',() => {
      // The agent can have asked it again since the row was drawn.
      const last = closedIn(UNANSWERED).find(({question:{key}}) => key === question.key);
      if (last) getStore().reopen(last.question);
      show(question.key);
    });
  }
  function clear(name) {
    undo.set(name,getStore().clear(closedIn(name)));
    paint();
    // The button under the focus is gone.
    box.focus({preventScroll:true});
  }
  function takeBack(name) {
    const run = undo.get(name);
    undo.delete(name);
    run();
    box.focus({preventScroll:true});
  }
  function closedParts(name, drawRow) {
    const items = closedIn(name);
    if (items.length) {
      const away = button('minibtn','Clear',() => clear(name));
      away.title = 'They stay in the chat';
      return [heading(name,away),create('div',{className:'ask-options'},...items.map(drawRow))];
    }
    return undo.has(name) ? [heading(name + ': cleared',button('minibtn','Undo',() => takeBack(name)))] : [];
  }
  function drawList() {
    const list = create('div',{className:'ask-list'}),shown = questions();
    for (const [level,name] of (getStore()?.levels ?? []).entries()) {
      const own = shown.filter(({group}) => group.level === level);
      if (own.length) list.append(heading(name),create('div',{className:'ask-options'},...own.map(one => openRow(one,shown.indexOf(one) + 1))));
    }
    list.append(...closedParts(UNANSWERED,unansweredRow),...closedParts(ANSWERED,closedRow));
    if (!list.childElementCount) list.append(create('small',{textContent:'No questions in this chat'}));
    // An equal list stays, with its place and its focus.
    if (!body.firstElementChild?.isEqualNode(list)) body.replaceChildren(list);
  }
  function drawQuestion(own) {
    form = createForm(own,{kit,store:getStore(),actions:[next],shelf:contexts.shelfOf(own,mark => context().reveal(mark))});
    const answer = create('div',{className:'ask-answer'},form.box);
    body.replaceChildren(contexts.hasContext(own) ? contexts.split(own,'tab',answer,size) : answer);
    if (context()) context().show();
  }
  function paintEnd() {
    const store = getStore(),parts = [];
    for (const group of current === ALL ? groups() : []) {
      const fault = store.faultOf(group);
      if (fault) parts.push(createFault(fault,() => contexts.send(group)));
      else if (store.count(group)) {
        const wait = waitText(store,group),send = button('mainbtn',sendText(store,group),() => contexts.send(group),wait || group.questions[0].prompt);
        send.disabled = store.isSending(group) || !!wait;
        parts.push(create('div',{className:'ask-actions'},send));
      }
    }
    end.hidden = !parts.length;
    end.replaceChildren(...parts);
  }
  function paint() {
    const left = open();
    tab.rename(left.length ? `Questions ${left.length}` : 'Questions');
    if (!tab.isOpen() || !getStore()) return;
    const own = question();
    if (!own || getStore().isSending(own.group)) current = ALL;
    if (current === ALL) drawList();
    else if (drawn !== own) drawQuestion(own);
    drawn = current === ALL ? undefined : own;
    if (drawn) form.paint();
    all.setAttribute('aria-pressed',current === ALL);
    steps.replaceChildren(...drawSteps(kit,getStore(),questions(),question(),show));
    next.textContent = left.some(({key}) => key !== current) ? 'Next' : 'Check answers';
    next.title = drawn && !waitText(getStore(),drawn.group) ? 'Enter, or Ctrl+Enter to send' : 'Enter';
    paintEnd();
  }
  /** key: a question, or nothing for all of them. act(view) gets the context of the question. */
  function show(key = ALL, act) {
    current = key;
    undo.clear();
    tab.open();
    paint();
    box.focus({preventScroll:true});
    if (act && context()) act(context());
  }
  function forward() {
    if (current === ALL) return end.querySelector('button:enabled')?.click();
    const keys = questions().map(({key}) => key),left = open().map(({key}) => key).filter(key => key !== current);
    show(left.find(key => keys.indexOf(key) > keys.indexOf(current)) ?? left[0]);
  }
  function send() {
    if (current === ALL) return forward();
    const {group} = question(),unanswered = nextOpen(getStore(),question());
    if (unanswered) return show(unanswered.key);
    if (getStore().missing(group)) return;
    contexts.send(group);
    // The list takes the place of the form that had the focus.
    box.focus({preventScroll:true});
  }
  function step(by) {
    const keys = [ALL,...questions().map(({key}) => key)],wanted = keys[keys.indexOf(current) + by];
    if (wanted) show(wanted);
  }
  contexts.readByKeys(box,context);
  answerByKeys(box,{store:getStore,current:question,form:() => form,forward,send,step});
  box.addEventListener('keydown',event => {
    if (event.key !== 'Escape' || !event.target.closest('.answer-input')) return;
    event.stopPropagation();
    box.focus();
  });

  return {
    paint,show,
    /** The row above the message field. It stays while a question has no answer. */
    drawEntry(place) {
      const facts = [questions().length && questions().length + ' open',closedIn(UNANSWERED).length && closedIn(UNANSWERED).length + ' without answer'].filter(Boolean).join(' · ');
      if (!facts) return;
      const row = button('view-row ask-call','',() => show(open()[0]?.key),'Open Questions');
      row.append(drawing(kit.icon('prompt')),create('span',{textContent:'Questions'}),create('small',{textContent:facts}),drawing(kit.goto));
      place.append(row);
    }
  };
};
