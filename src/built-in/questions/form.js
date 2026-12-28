// The form of one question. The chat, the tab and the Inbox show the same one.
const {create,button,drawing,isInside,count,fileName} = require('./dom');
const {isAnswered,plain} = require('./text');

/** A number in front of a row, or the icon of an answer. */
const leadOf = (kit, content) => content === 'done' ? drawing(kit.icon('done')) : create('small',{className:'ask-key',textContent:content});

function placeholderOf({skip,picked}, hasOptions) {
  if (skip) return 'Why not (optional)…';
  if (picked.length) return 'Add a note…';
  return hasOptions ? 'Or your own answer…' : 'Your answer…';
}

/**
 * aside: next to the question. actions: below the field. shelf: the comments on the context. openFile(path): makes the
 * names of the context files links. openLink({path, line}): shows a file that the question names, outside of the chat.
 * withFiles: shows these files too. place: where the chat of the question has its files. isNamed: the prompt stands above
 * the form already. focus(): to the field. start(): to the first option. Returns {box, paint(), focus(), start()}.
 */
function createForm(question, {kit,store,shelf,aside = [],actions = [],openFile,openLink,withFiles = false,place,isNamed = false}) {
  const {prompt,multi,options,urgent,now,files} = question;
  // A text without pictures stays as the agent wrote it.
  const isRich = text => plain(text) !== text;
  function promptOf() {
    const text = kit.answer(prompt,place,openLink);
    text.classList.add('ask-prompt');
    return text;
  }
  function textOf(label) {
    const text = create('span',{textContent:isRich(label) ? '' : label});
    if (isRich(label)) text.append(kit.answer(label,place));
    return text;
  }
  const rows = options.map(({label,about,recommended},index) => {
    const row = button('view-row ask-row','',() => store.pick(question,index));
    row.setAttribute('role',multi ? 'checkbox' : 'radio');
    row.append(leadOf(kit,String(index + 1)),textOf(label),create('small',{textContent:[about,recommended && 'Recommended'].filter(Boolean).join(' · ')}));
    return row;
  });
  const list = create('div',{className:'ask-options'},...rows);
  list.setAttribute('role',multi ? 'group' : 'radiogroup');
  const fact = (name, ...parts) => create('p',{className:'ask-fact'},create('strong',{textContent:name}),' ',...parts);
  const links = openFile ? files.flatMap((path,index) => [index ? ' · ' : '',button('ask-link',fileName(path),() => openFile(path),path)]) : [];
  const field = kit.answerField(change => store.change(question,change));
  field.element.prepend(shelf.element);
  const skip = button('minibtn','Not needed',() => store.skip(question),'Not needed (0)');
  const about = [...isNamed ? [] : [isRich(prompt) ? promptOf() : create('strong',{textContent:prompt})],...multi ? [create('small',{textContent:'Choose any'})] : [],...aside];
  const box = create('section',{className:question.group.level === 2 ? 'ask later' : 'ask'},
    ...about.length ? [create('div',{className:'ask-head'},...about)] : [],
    ...urgent ? [fact('Urgent:',urgent)] : [],...now ? [fact('Until you answer:',now)] : [],...links.length ? [fact('Context:',...links)] : [],
    ...isNamed && isRich(prompt) ? [kit.answer(prompt,place,openLink)] : [],...withFiles ? files.map(kit.file) : [],
    ...rows.length ? [list] : [],field.element,create('div',{className:'ask-actions'},...actions,skip));

  function paint() {
    const answer = store.answerOf(question);
    rows.forEach((row,index) => {
      const isPicked = answer.picked.includes(options[index].label);
      if (row.getAttribute('aria-checked') === String(isPicked)) return;
      row.setAttribute('aria-checked',isPicked);
      row.firstElementChild.replaceWith(leadOf(kit,isPicked ? 'done' : String(index + 1)));
    });
    skip.setAttribute('aria-pressed',answer.skip);
    field.paint({text:answer.text,files:answer.files,placeholder:placeholderOf(answer,rows.length > 0)});
    shelf.update();
    box.inert = store.isSending(question.group);
  }
  paint();
  return {box,paint,focus:field.focus,start:() => rows.length ? rows[0].focus({preventScroll:true}) : field.focus()};
}

const hasModifier = ({ctrlKey,altKey,metaKey}) => ctrlKey || altKey || metaKey;
const isSendKey = ({key,ctrlKey,metaKey,altKey,shiftKey,isComposing}) => key === 'Enter' && (ctrlKey || metaKey) && !altKey && !shiftKey && !isComposing;
/** Chooses with 1–9 and 0. Returns whether the key did something. */
function chooseByKey(question, store, event) {
  const {key} = event;
  if (hasModifier(event)) return false;
  if (key === '0') store.skip(question);
  else if (question.options[key - 1]) store.pick(question,key - 1);
  else return false;
  return true;
}
/** The keys of a view with one question: Enter goes on, Ctrl+Enter sends or goes to what has no answer, ← and → change the question, a letter starts an own answer. */
function answerByKeys(box, {store,current,form,forward,send,step}) {
  box.addEventListener('keydown',event => {
    const {key,target} = event;
    // A comment on the context has the same keys.
    if (event.defaultPrevented) return;
    if (isSendKey(event)) {
      event.preventDefault();
      if (!event.repeat) send();
      return;
    }
    if (event.isComposing || hasModifier(event)) return;
    // An option keeps the focus after a click, and Enter must not take the choice back.
    if (key === 'Enter' && !event.shiftKey && !isInside(box,target,'a,button:not([role]),.sash,.review-frame')) {
      event.preventDefault();
      return forward();
    }
    if (isInside(box,target,'textarea,input,.sash,.review-frame') || event.shiftKey) return;
    const by = {ArrowLeft:-1,ArrowRight:1}[key];
    if (by) step(by);
    else if (current() && !chooseByKey(current(),store(),event) && /^[^\s\d]$/u.test(key)) form().focus();
  });
}

/** The answers stay in the form. */
function createFault(message, retry) {
  const fault = create('div',{className:'launch-error'},create('strong',{textContent:'The answers were not sent'}),create('span',{textContent:message}),button('minibtn','Try again',retry));
  fault.setAttribute('role','alert');
  return fault;
}
function sendText(store, group) {
  const number = group.questions.length;
  return store.isSending(group) ? 'Sending…' : number > 1 ? `Send ${count(number,'answer')}` : 'Send answer';
}
/** Why the answers cannot go yet, or an empty text. */
function waitText(store, group) {
  const number = store.missing(group);
  return !number ? '' : group.questions.length === 1 ? 'No answer yet' : `${count(number,'question')} without answer`;
}
/** The question of the same group that needs an answer next: after this one, then before it. */
function nextOpen(store, question) {
  const {questions} = question.group,at = questions.indexOf(question);
  return [...questions.slice(at + 1),...questions.slice(0,at)].find(one => !isAnswered(store.answerOf(one)));
}
/** One button for each question of the group, with its state. */
function drawSteps(kit, store, questions, current, show) {
  return questions.map((question,index) => {
    const answer = store.answerOf(question),step = button('','',() => show(question.key),plain(question.prompt));
    if (isAnswered(answer) && !answer.skip) step.append(drawing(kit.icon('done')));
    else step.textContent = answer.skip ? '–' : String(index + 1);
    step.setAttribute('aria-pressed',question === current);
    return step;
  });
}

module.exports = {createForm,isSendKey,chooseByKey,answerByKeys,createFault,sendText,waitText,nextOpen,drawSteps};
