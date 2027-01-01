// The row above the message field: the open questions of this chat. It opens to their list.
const {create,button,closeButton} = require('./dom');
const {isAnswered,plain} = require('./text');

/**
 * goTo(key): shows a question in the chat. close(question): takes it away without an answer.
 * Returns {element, paint(questions, answerOf)}.
 */
module.exports = function createPanel(kit, {goTo,close}) {
  const row = kit.fieldRow(),list = create('div',{className:'ask-open'});
  row.element.classList.add('ask-call');
  row.element.hidden = true;
  row.content.append(list);
  // The rows that stand in the list: {question: its row}.
  let rows = new Map();

  function rowOf(question) {
    const name = plain(question.prompt),note = create('small');
    const go = button('view-row','',() => goTo(question.key),name + '\nShow in the chat');
    go.append(create('span',{textContent:name}),note);
    const cross = closeButton(kit,() => close(question));
    return {element:create('div',{className:'ask-found'},go,create('span',{className:'ask-goto'},cross)),go,note,cross};
  }
  return {element:row.element,paint(questions,answerOf) {
    row.element.hidden = !questions.length;
    row.show({icon:kit.icon('prompt'),name:'Questions',note:questions.length + ' open'});
    // A row that goes away with the keys in it leaves them to the row that takes its place.
    const at = [...list.children].indexOf(document.activeElement?.closest('.ask-found'));
    const next = new Map();
    for (const question of questions) {
      const own = rows.get(question) ?? rowOf(question),isReady = isAnswered(answerOf(question));
      own.note.textContent = isReady ? 'Not sent' : '';
      own.go.classList.toggle('is-open',isReady);
      next.set(question,own);
    }
    for (const [question,{element}] of rows) if (!next.has(question)) element.remove();
    rows = next;
    [...next.values()].forEach(({element},index) => {
      if (list.children[index] !== element) list.insertBefore(element,list.children[index] ?? null);
    });
    if (at >= 0 && !list.contains(document.activeElement)) [...next.values()][Math.min(at,next.size - 1)]?.cross.focus({preventScroll:true});
  }};
};
