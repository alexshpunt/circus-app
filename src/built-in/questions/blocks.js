// The questions in the text of the agent. An open one is a form, and one that is over shows its answer.
const {create,button,drawing} = require('./dom');
const {createForm,isSendKey,chooseByKey,createFault,sendText,waitText,nextOpen} = require('./form');
const {LANGUAGE,findBlocks,keyOf,parseQuestion,findAnswer,shorten,plain} = require('./text');

/** showInTab(key, act): opens the question in the tab. act(view) gets its context. */
module.exports = function createBlocks(circus, {getStore,contexts,showInTab}) {
  const {kit,chat} = circus;
  // used: the block that had the focus last.
  // search: the number of the last way to a question. A new one ends those before it.
  let blocks = [],used,search = 0;
  circus.addBlock(LANGUAGE,(box, {source,before,reply}) => {
    const known = blocks.find(block => block.box === box);
    if (known) known.reply = reply;
    else {
      const number = findBlocks(before).filter(block => block.source === source).length;
      const block = {box,reply,key:keyOf(chat.id,{source,number}),question:parseQuestion(source)};
      blocks.push(block);
      box.addEventListener('focusin',() => {used = block});
    }
    paint();
  });
  // A press on a text takes the focus away from the form. The key still belongs to the answer until the user goes to
  // another control, such as the message field.
  circus.onKey(event => {
    if (!isSendKey(event) || !used?.box.isConnected || !used.box.checkVisibility()) return;
    const {activeElement} = document,question = getStore()?.find(used.key);
    if (!question || !used.box.contains(activeElement) && !activeElement.contains(used.box)) return;
    event.preventDefault();
    if (event.repeat) return;
    const open = nextOpen(getStore(),question),block = open && blocks.findLast(({key}) => key === open.key);
    if (!block) return contexts.send(question.group);
    block.form.start();
    block.box.scrollIntoView({block:'nearest'});
  });

  function toTab(key) {
    const goto = button('iconbtn','',() => showInTab(key),'Open in Questions');
    goto.append(drawing(kit.goto));
    return goto;
  }
  function drawForm(block, question) {
    const {box} = block,store = getStore();
    block.form = createForm(question,{kit,store,withFiles:true,aside:[toTab(question.key)],
      shelf:contexts.shelfOf(question,mark => showInTab(question.key,view => view.reveal(mark))),
      openFile:path => showInTab(question.key,view => view.show(path))});
    block.end = create('div');
    box.onkeydown = event => {
      if (!event.target.closest('textarea,input')) chooseByKey(question,store,event);
    };
    box.replaceChildren(block.form.box,block.end);
  }
  /** unanswered: the question of the store, when the user can still answer it. */
  function drawText({box,question,reply}, answer, unanswered) {
    const text = create('div',{className:'md'});
    box.onkeydown = null;
    // Until the window has read the chat, the question stands as a text.
    text.innerHTML = kit.markdown(answer !== undefined ? shorten(answer) : reply === undefined ? question.options.map(({label}) => '- ' + plain(label)).join('\n') : 'No answer');
    const actions = unanswered ? [button('minibtn','Answer',() => getStore().reopen(unanswered))] : [];
    box.replaceChildren(create('div',{className:'ask-head'},create('strong',{textContent:plain(question.prompt)}),...actions,...getStore() ? [toTab()] : []),text);
  }
  function paintEnd(end, group) {
    const store = getStore(),fault = store.faultOf(group);
    if (fault) return end.replaceChildren(createFault(fault,() => contexts.send(group)));
    const wait = waitText(store,group),send = button('mainbtn',sendText(store,group),() => contexts.send(group),wait || 'Ctrl+Enter');
    send.disabled = store.isSending(group) || !!wait;
    end.replaceChildren(create('div',{className:'ask-actions'},send));
  }
  function paintBlock(block, isLatest) {
    const store = getStore(),question = isLatest && store?.find(block.key);
    if (!question) {
      const closed = isLatest ? store?.closedOf(chat.id).find(({question:{key}}) => key === block.key) : undefined;
      const answer = closed ? closed.answer : block.reply === undefined ? undefined : findAnswer(block.question,block.reply);
      const shown = JSON.stringify([!!store,block.reply === undefined,answer,closed?.question.id]);
      if (block.shown !== shown) drawText(block,answer,answer === store?.noAnswer ? closed?.question : undefined);
      block.shown = shown;
      return;
    }
    if (block.shown !== question) drawForm(block,question);
    block.shown = question;
    block.form.paint();
    if (question.group.questions.at(-1) === question) paintEnd(block.end,question.group);
  }
  function paint() {
    blocks = blocks.filter(({box}) => box.isConnected)
      .sort(({box}, other) => box.compareDocumentPosition(other.box) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
    // An agent can ask the same again. Only the last one is open.
    const latest = new Map(blocks.map(block => [block.key,block]));
    for (const block of blocks) paintBlock(block,latest.get(block.key) === block);
  }
  return {
    paint,
    /** Goes to a question in the chat, also in a part that is not loaded yet. */
    async reveal(key) {
      const own = ++search,find = () => blocks.findLast(block => block.key === key);
      try {
        while (!find() && await chat.loadOlder()) if (own !== search) return;
      } catch {
        // The chat told why the older part did not come.
        return;
      }
      if (own !== search) return;
      if (find()) chat.showPlace(find().box);
      else kit.toast('This question is not in the chat any more');
    }
  };
};
