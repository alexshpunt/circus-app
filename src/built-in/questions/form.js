// The form of one question in the chat.
const {create,button,drawing,closeButton,count,fileName} = require('./dom');
const {isAnswered,plain} = require('./text');

/** A number in front of a row, or the icon of an answer. */
const leadOf = (kit, content) => content === 'done' ? drawing(kit.icon('done')) : create('small',{className:'ask-key',textContent:content});

function placeholderOf({skip,picked}, hasOptions) {
  if (skip) return 'Why not (optional)…';
  if (picked.length) return 'Add a note…';
  return hasOptions ? 'Or your own answer…' : 'Your answer…';
}

/**
 * shelf: the comments on what the agent wrote and showed. openFile(path): shows a file of the question in a tab.
 * Returns {box, paint(), focus(), start()}. focus(): to the field. start(): to the first option.
 */
function createForm(question, {kit,store,shelf,openFile}) {
  const {prompt,multi,options,urgent,now,files} = question;
  // A text without pictures stays as the agent wrote it.
  const isRich = text => plain(text) !== text;
  function promptOf() {
    const text = kit.answer(prompt);
    text.classList.add('ask-prompt');
    return text;
  }
  function textOf(label) {
    const text = create('span',{textContent:isRich(label) ? '' : label});
    if (isRich(label)) text.append(kit.answer(label));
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
  const links = files.flatMap((path,index) => [index ? ' · ' : '',button('ask-link',fileName(path),() => openFile(path),path)]);
  const field = kit.answerField(change => store.change(question,change));
  field.element.prepend(shelf.element);
  const skip = button('minibtn','Not needed',() => store.skip(question),'Not needed (0)');
  const about = [isRich(prompt) ? promptOf() : create('strong',{textContent:prompt}),...multi ? [create('small',{textContent:'Choose any'})] : []];
  const box = create('section',{className:question.group.level === 2 ? 'ask later' : 'ask'},
    create('div',{className:'ask-head'},...about,closeButton(kit,() => store.clear([question]))),
    ...urgent ? [fact('Urgent:',urgent)] : [],...now ? [fact('Until you answer:',now)] : [],...links.length ? [fact('Context:',...links)] : [],
    ...files.map(kit.file),
    ...rows.length ? [list] : [],field.element,create('div',{className:'ask-actions'},skip));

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
/** The answers stay in the form. */
function createFault(message, retry) {
  const fault = create('div',{className:'launch-error'},create('strong',{textContent:'The answers were not sent'}),create('span',{textContent:message}),button('minibtn','Try again',retry));
  fault.setAttribute('role','alert');
  return fault;
}
function sendText(store, group) {
  if (store.isSending(group)) return 'Sending…';
  const batch = store.batchOf(group),number = batch.flatMap(({questions}) => questions).length;
  return batch.length > 1 ? `Send all ${count(number,'answer')}` : number > 1 ? `Send ${count(number,'answer')}` : 'Send answer';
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

module.exports = {createForm,isSendKey,chooseByKey,createFault,sendText,waitText,nextOpen};
