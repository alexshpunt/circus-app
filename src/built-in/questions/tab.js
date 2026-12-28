// The tab Questions: all questions of the chat on cards that unfold, or one question with its context.
const {create,button,drawing} = require('./dom');
const {createForm,answerByKeys,createFault,sendText,waitText,nextOpen,drawSteps} = require('./form');
const {isAnswered,plain,shorten,toRow} = require('./text');

const ALL = 'all',OPEN = 'Not answered',ANSWERED = 'Answered';
const LONGEST = 80; // characters of a question that say which one a comment is about

/** Puts these nodes into the box. A node that stays does not move, so it keeps its focus. */
function arrange(box, nodes) {
  for (const node of [...box.children]) if (!nodes.includes(node)) node.remove();
  nodes.forEach((node,index) => {
    if (box.children[index] !== node) box.insertBefore(node,box.children[index] ?? null);
  });
}

/** reveal(key): shows a question in the chat. Returns {paint(), show(key, act), drawEntry(box)}. */
module.exports = function createTab(circus, {getStore,contexts,reveal}) {
  const {kit,chat} = circus;
  const tab = circus.addTab({name:'Questions',icon:'prompt',open:key => show(key)}),{box} = tab;
  const size = {value:0};
  // The way back of each list that the user cleared, until they go to another view of the tab.
  const undo = new Map();
  // The cards of the list: {id: {question, words, element, paint()}}. unfolded: the IDs of the open ones.
  const cards = new Map(),unfolded = new Set();
  let current = ALL,form,drawn;

  const groups = () => getStore()?.groupsOf(chat.id) ?? [],answered = () => getStore()?.listOf(chat.id) ?? [];
  const questions = () => groups().flatMap(({questions}) => questions);
  const shownOne = () => questions().find(({key}) => key === current);
  const cardIn = () => [...cards.values()].find(({element}) => element.contains(document.activeElement));
  /** The question that the keys belong to: the shown one, or the one on the card with the focus. */
  const question = () => current === ALL ? questions().find(one => one === cardIn()?.question) : shownOne();
  const open = () => questions().filter(one => !isAnswered(getStore().answerOf(one)) && !getStore().isSending(one.group));
  const context = () => shownOne() && contexts.hasContext(shownOne()) ? contexts.viewOf(shownOne(),'tab') : undefined;

  const all = button('','All',() => show(current === ALL ? open()[0]?.key : ALL));
  const steps = create('div',{className:'ask-steps'}),body = create('div',{className:'ask-body'}),list = create('div',{className:'ask-list'});
  const empty = create('small',{textContent:'No questions in this chat'});
  const main = button('mainbtn','',() => forward()),end = create('div',{className:'ask-end'});
  box.classList.add('ask-user-tab');
  box.append(create('div',{className:'review-bar'},all,steps),body);

  /** The button of a form: to the next question of the group, or the way to the agent. */
  function paintMain(button, one) {
    const store = getStore(),next = nextOpen(store,one),wait = waitText(store,one.group),isSending = store.isSending(one.group);
    button.textContent = next && !isSending ? 'Next' : sendText(store,one.group);
    button.title = next ? 'Enter' : wait || 'Ctrl+Enter';
    button.disabled = isSending || !next && !!wait;
  }
  function paintFault(place, {group}) {
    const fault = getStore().faultOf(group);
    place.replaceChildren(...fault ? [createFault(fault,() => contexts.send(group))] : []);
  }
  function wordsOf(one) {
    const store = getStore(),answer = store.answerOf(one);
    if (store.isSending(one.group)) return 'Sending…';
    if (store.faultOf(one.group)) return 'Not sent';
    if (!isAnswered(answer)) return one.urgent ?? (one.now ? 'for now: ' + one.now : '');
    const parts = [store.wordsOf(one),...answer.files.map(kit.fileName),answer.comments.length && `${answer.comments.length} on the context`].filter(Boolean);
    return [...parts,'not sent'].join(' · ');
  }
  function nameOf({prompt}) {
    const words = plain(prompt);
    return words.length > LONGEST ? words.slice(0,LONGEST).trimEnd() + '…' : words;
  }
  function foldOf(id, draw) {
    return open => {
      if (open) unfolded.add(id);
      else unfolded.delete(id);
      draw();
    };
  }
  function createOpenCard(one, id) {
    const place = create('div',{className:'ask-end'});
    const send = button('mainbtn','',() => forward(one));
    const card = kit.card({name:plain(one.prompt),open:unfolded.has(id),toggled:foldOf(id,draw)});
    card.element.dataset.scope = nameOf(one);
    let own;
    function draw() {
      if (!card.element.open || own) return;
      const more = contexts.hasContext(one) ? [button('minibtn','Show context',() => show(one.key))] : [];
      own = createForm(one,{kit,openLink:target => contexts.openFile(one,target),store:getStore(),isNamed:true,actions:[send,...more],shelf:contexts.shelfOf(one,mark => show(one.key,view => view.reveal(mark))),openFile:path => show(one.key,view => view.show(path))});
      card.body.append(own.box,place);
      paint();
    }
    function paint() {
      card.note(wordsOf(one));
      if (!own) return;
      own.paint();
      paintMain(send,one);
      paintFault(place,one);
    }
    draw();
    return {question:one,element:card.element,paint,form:() => own};
  }
  function createAnsweredCard({question:one,answer}, id) {
    const card = kit.card({name:plain(one.prompt),open:unfolded.has(id),toggled:foldOf(id,draw)});
    card.element.dataset.scope = nameOf(one);
    card.note(toRow(answer));
    function draw() {
      if (!card.element.open || card.body.childElementCount) return;
      card.body.append(create('div',{className:'md',innerHTML:kit.markdown(shorten(answer))}),create('div',{className:'ask-actions'},button('minibtn','Show in the chat',() => reveal(one.key))));
    }
    draw();
    return {question:one,words:answer,element:card.element,paint() {},form() {}};
  }
  /** The same card for the same question, so that it stays as the user left it. */
  function cardOf(id, one, words, createOne) {
    const known = cards.get(id);
    if (known?.question !== one || known.words !== words) cards.set(id,createOne(id));
    return cards.get(id);
  }

  function clear(name, items) {
    undo.set(name,getStore().clear(items));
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
  /** none: the words when no question is left. */
  function createList(name, icon, className, none) {
    const act = button('minibtn','',() => act.run());
    const card = kit.card({name,lead:create('span',{className:'ask-lead'},drawing(icon)),actions:[act],isCarrier:true,open:true});
    const empty = create('div',{className:'card-empty',textContent:none});
    card.element.classList.add(className);
    return {
      element:card.element,
      /** clearable: the questions that Clear takes away. */
      paint(items, clearable) {
        const isUndo = undo.has(name);
        arrange(card.body,items.length ? items.map(({element}) => element) : [empty]);
        card.note(items.length ? String(items.length) : 'Cleared');
        act.hidden = !isUndo && !clearable.length;
        act.textContent = isUndo ? 'Undo' : 'Clear';
        act.title = isUndo ? 'Bring them back' : name === OPEN ? 'Take away those that the agent does not wait for. They stay in the chat' : 'They stay in the chat';
        act.run = () => isUndo ? takeBack(name) : clear(name,clearable);
        return items.length || isUndo ? [card.element] : [];
      }
    };
  }
  const lists = {open:createList(OPEN,kit.icon('prompt'),'ask-waiting','No questions without an answer'),answered:createList(ANSWERED,kit.icon('done'),'ask-answered','No answered questions')};
  function drawList() {
    const waiting = questions(),done = answered();
    const openCards = waiting.map(one => cardOf('open ' + one.key,one,undefined,id => createOpenCard(one,id)));
    const doneCards = done.map(item => cardOf('answered ' + item.question.id,item.question,item.answer,id => createAnsweredCard(item,id)));
    const kept = new Set([...openCards,...doneCards]);
    for (const [id,card] of cards) if (!kept.has(card)) cards.delete(id);
    for (const card of openCards) card.paint();
    const parts = [...lists.open.paint(openCards,waiting.filter(({passed}) => passed)),...lists.answered.paint(doneCards,done.map(({question}) => question))];
    arrange(list,parts.length ? parts : [empty]);
    if (body.firstElementChild !== list) body.replaceChildren(list);
  }
  function drawQuestion(own) {
    form = createForm(own,{kit,openLink:target => contexts.openFile(own,target),store:getStore(),actions:[main],shelf:contexts.shelfOf(own,mark => context().reveal(mark))});
    const answer = create('div',{className:'ask-answer'},form.box,end);
    body.replaceChildren(contexts.hasContext(own) ? contexts.split(own,'tab',answer,size) : answer);
    if (context()) context().show();
  }
  function paint() {
    const left = open();
    tab.rename(left.length ? `Questions ${left.length}` : 'Questions');
    if (!tab.isOpen() || !getStore()) return;
    const own = shownOne();
    if (!own || getStore().isSending(own.group)) current = ALL;
    // A comment belongs to one question, or to the list.
    tab.shows(current === ALL ? undefined : {id:own.key,name:nameOf(own)});
    if (current === ALL) drawList();
    else if (drawn !== own) drawQuestion(own);
    drawn = current === ALL ? undefined : own;
    if (drawn) {
      form.paint();
      paintMain(main,drawn);
      paintFault(end,drawn);
    }
    all.setAttribute('aria-pressed',current === ALL);
    steps.replaceChildren(...drawSteps(kit,getStore(),questions(),shownOne(),show));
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
  /** To the next question of the group without an answer, or the answers go. */
  function forward(one = question()) {
    if (!one) return;
    const next = nextOpen(getStore(),one);
    if (!next) {
      if (getStore().missing(one.group)) return;
      contexts.send(one.group);
      // The list takes the place of the form that had the focus.
      box.focus({preventScroll:true});
    } else if (current !== ALL) show(next.key);
    else {
      const card = cards.get('open ' + next.key);
      card.element.open = true;
      unfolded.add('open ' + next.key);
      card.element.firstElementChild.focus();
    }
  }
  function step(by) {
    if (current === ALL && cardIn()) return;
    const keys = [ALL,...questions().map(({key}) => key)],wanted = keys[keys.indexOf(current) + by];
    if (wanted) show(wanted);
  }
  contexts.readByKeys(box,context);
  const formNow = () => current === ALL ? cardIn()?.form() : form;
  answerByKeys(box,{store:getStore,current:() => formNow() && question(),form:formNow,forward:() => forward(),send:() => forward(),step});
  box.addEventListener('keydown',event => {
    if (event.key !== 'Escape' || !event.target.closest('.answer-input')) return;
    event.stopPropagation();
    (current === ALL ? cardIn().element.firstElementChild : box).focus();
  });

  return {
    paint,show,
    /** The row above the message field. It stays while a question has no answer. */
    drawEntry(place) {
      if (!questions().length) return;
      const row = button('view-row ask-call','',() => show(open()[0]?.key),'Open Questions');
      row.append(drawing(kit.icon('prompt')),create('span',{textContent:'Questions'}),create('small',{textContent:questions().length + ' open'}),drawing(kit.goto));
      place.append(row);
    }
  };
};
