// The messages that the agent has not taken yet: one list above the message field, for messages and for answers to
// questions. Each row can go now, change or leave. The list draws often, so a row stays as long as nothing in it changes.
const {cross} = require('cross');
const createCardActions = require('card-actions');

const ANSWER = /^\*\*([^\n]+?)\*\*(?:\s+|$)([\s\S]*)$/;
const isPlain = ({ctrlKey,metaKey,altKey,shiftKey,isComposing}) => !ctrlKey && !metaKey && !altKey && !shiftKey && !isComposing;
const toLine = text => text.replace(/!\[([^\]]*)\]\([^)]*\)/g,(_, name) => name || 'Picture').replace(/\*\*/g,'').replace(/\s+/g,' ').trim();

/** The parts of a message that answers a question of the agent: {ask, say}. Any other message has only `say`. */
function partsOf(value) {
  const [,ask,say] = value.match(ANSWER) ?? [];
  return ask ? {ask,say} : {say:value};
}

/**
 * element: the list. icons: {answer, message, now, edit}. createField(changed): the field, see editor/answer-field.
 * wordsOf(text): the text without addresses of files. draw(place, texts): shows a message with its pictures and recordings. split(text): {text, files}.
 * state(): {entries: [[entry]], removed: [{entry, next}], isPaused, isCompacting, isWorking}. The entries of one group are one message.
 * actions: can(entry), sendNow(entries), hold(entry), release(entry, text), remove(entries), undo().
 * lost(text, error): the agent took the message before the edit was saved. leave(): the list has nothing to hold the focus.
 */
module.exports = function createQueueList({element,icons,createField,wordsOf,draw,split,state,actions,lost,leave}) {
  const rows = new Map();
  let opened,editing;
  element.setAttribute('role','group');
  element.setAttribute('aria-label','Messages that wait');

  const make = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag),props);
    node.append(...children.filter(Boolean));
    return node;
  };
  function button(kind, icon, title, run) {
    const node = make('button',{type:'button',className:'icon-button',innerHTML:icon,title,onclick:run});
    node.dataset.queue = kind;
    node.setAttribute('aria-label',title);
    return node;
  }
  function whenOf(entry, isBehindEdit) {
    const {isPaused,isCompacting} = state();
    if (entry.isGoing) return 'Now';
    if (entry.isHeld) return 'Waits for your edit';
    if (isBehindEdit) return 'After your edit';
    if (isCompacting) return 'After compaction';
    if (isPaused) return 'Waits for you';
    return entry.mode === 'steer' ? 'After this step' : 'After the work';
  }
  const rowOf = id => [...element.children].find(row => row.dataset.id === id);
  const focusOn = (id, kind) => rowOf(id)?.querySelector(`[data-queue=${kind}]`)?.focus({preventScroll:true});

  async function edit(entry) {
    if (editing) await editing.end(false);
    const own = editing = createEditor(entry);
    paint();
    own.focus();
    own.element.scrollIntoView({block:'nearest'});
    try {
      await (own.held = actions.hold(entry));
    } catch (error) {
      if (editing === own) editing = undefined;
      lost(own.hasChanged() ? own.value() : '',error);
      paint();
    }
  }
  function createEditor(entry) {
    const {ask,say} = partsOf(entry.value),note = make('small',{textContent:'It waits until you save.'}),before = split(say);
    let draft = before;
    const field = createField(change => {
      draft = change;
      show();
    });
    const own = {id:entry.id,element:make('div',{className:'queue-edit card-form'}),focus:() => field.focus(),
      hasChanged:() => draft.text !== before.text || draft.files !== before.files,
      value() {
        const words = [field.write(draft.files),draft.text.trim()].filter(Boolean).join('\n\n');
        return ask ? `**${ask}** ${words}` : words;
      },
      async end(isSaved) {
        if (own.element.inert || isSaved && (!await field.finish() || isEmpty() || own.element.inert)) return;
        own.element.inert = true;
        try {
          await own.held;
          await actions.release(entry,isSaved && own.hasChanged() ? own.value() : undefined);
        } catch (error) {
          if (editing === own) lost(isSaved && own.hasChanged() ? own.value() : '',error);
        }
        if (editing !== own) return;
        editing = undefined;
        paint();
        if (rowOf(entry.id)) focusOn(entry.id,'edit');
        else leave();
      }};
    const isEmpty = () => !draft.text.trim() && !draft.files.length;
    const buttons = createCardActions({cancel:() => own.end(false),apply:() => own.end(true),name:'Save',
      titles:['Keep the message as it is (Esc)','Put it back into the queue (Enter)']});
    function show() {
      buttons.lastElementChild.disabled = isEmpty() && !draft.isRecording;
      field.paint({...draft,placeholder:'Edit the message…'});
    }
    buttons.prepend(note);
    own.element.append(...[ask && make('span',{className:'queue-ask',textContent:ask}),field.element,buttons].filter(Boolean));
    own.element.addEventListener('keydown',event => {
      const isSave = event.key === 'Enter' && event.target.matches('textarea') && isPlain(event);
      if (!isSave && event.key !== 'Escape' || event.isComposing) return;
      event.preventDefault();
      // Escape in the chat stops the agent.
      event.stopPropagation();
      own.end(isSave);
    });
    show();
    return own;
  }
  // Keeps the focus in the list, so that the keyboard can go on.
  function remove(entries) {
    actions.remove(entries);
    paint();
    const undo = element.querySelector('[data-queue=undo]');
    if (undo) undo.focus({preventScroll:true});
    else leave();
  }
  function createRow(group, isBehindEdit) {
    const [entry] = group,isEdited = editing?.id === entry.id,isOpen = opened === entry.id && !isEdited;
    const value = group.map(({value}) => value).join('\n\n'),{ask,say} = partsOf(value),line = toLine(wordsOf(say));
    const can = actions.can(entry),{isWorking,isCompacting} = state();
    const canEdit = can.edit && group.length === 1 && !/!\[Voice message\]/.test(value);
    const key = JSON.stringify([value,isOpen,isEdited,whenOf(entry,isBehindEdit),can,canEdit,isWorking,isCompacting,group.length]);
    const known = rows.get(entry.id);
    // A field that moves to another row loses the focus, and the next keys of the user go nowhere. So its row stays until the
    // edit ends, whatever the host tells.
    if (isEdited && known?.row.contains(editing.element)) return known.row;
    // The entry of a row can come again as another object, after a replay.
    if (known?.key === key && known.entry === entry) return known.row;
    const row = make('div',{className:'queue-row'});
    row.dataset.id = entry.id;
    row.classList.toggle('open',isOpen || isEdited);
    const kind = make('span',{className:'queue-kind',innerHTML:ask ? icons.answer : icons.message,title:ask ? 'Answer to a question' : 'Message'});
    if (isEdited) row.append(kind,editing.element);
    else {
      const text = make('button',{type:'button',className:'queue-text',title:isOpen ? 'Show one line' : 'Show the whole message',onclick() {
        opened = isOpen ? undefined : entry.id;
        paint();
        focusOn(entry.id,'text');
      }},ask && make('span',{className:'queue-ask',textContent:ask}),make('span',{className:'queue-say',textContent:isOpen ? wordsOf(say).replace(/\*\*/g,'').trim() : line}));
      text.dataset.queue = 'text';
      text.setAttribute('aria-expanded',isOpen);
      const tools = make('span',{className:'queue-tools'},
        can.now && !isCompacting && !entry.isGoing && button('now',icons.now,isWorking ? 'Send now. The current step stops' : 'Send now',() => actions.sendNow(group)),
        canEdit && button('edit',icons.edit,'Edit',() => edit(entry)),
        can.remove && button('remove',cross,ask ? 'Take back. The question opens again' : 'Remove',() => remove(group)));
      row.append(kind,text,make('span',{className:'queue-when',textContent:whenOf(entry,isBehindEdit)}),tools);
      // The text stands in the row already. Pictures and recordings come below it.
      if (isOpen && /!\[[^\]]*\]\(/.test(value)) {
        const whole = make('div',{className:'queue-whole md'});
        row.append(whole);
        draw(whole,group.map(({value}) => value));
      }
    }
    rows.set(entry.id,{key,entry,row});
    return row;
  }
  function createUndo({entry}) {
    const isAnswer = !!partsOf(entry.value).ask;
    const undo = make('button',{type:'button',className:'queue-undo',textContent:'Undo',title:'Bring it back into the queue',onclick() {
      actions.undo();
      paint();
      if (rowOf(entry.id)) focusOn(entry.id,'text');
      else leave();
    }});
    undo.dataset.queue = 'undo';
    const row = make('div',{className:'queue-row gone'},make('span',{className:'queue-say',role:'status',textContent:isAnswer ? 'Answer taken back' : 'Message removed'}),undo);
    row.dataset.id = 'undo';
    return row;
  }
  let undoRow;
  function paint() {
    const {entries,removed} = state(),wanted = [];
    let isBehindEdit = false;
    // Several messages that left together come back together.
    const [gone] = removed;
    if (!gone) undoRow = undefined;
    else if (undoRow?.entry !== gone.entry) undoRow = {entry:gone.entry,row:createUndo(gone)};
    for (const group of entries) {
      if (gone && gone.next === group[0].id) wanted.push(undoRow.row);
      wanted.push(createRow(group,isBehindEdit));
      isBehindEdit ||= group.some(({isHeld}) => isHeld) || editing?.id === group[0].id;
    }
    if (gone && !wanted.includes(undoRow.row)) wanted.push(undoRow.row);
    const ids = new Set(entries.map(([{id}]) => id));
    for (const id of rows.keys()) if (!ids.has(id)) rows.delete(id);
    // The agent took the message, or it left in another window.
    if (editing && !ids.has(editing.id)) {
      const own = editing;
      editing = undefined;
      if (own.hasChanged()) lost(own.value(),new Error('The agent has this message already'));
    }
    if (wanted.length === element.children.length && wanted.every((row, i) => element.children[i] === row)) return;
    const active = element.contains(document.activeElement) && document.activeElement,scroll = element.scrollTop;
    for (const row of [...element.children]) if (!wanted.includes(row)) row.remove();
    // Only the rows that are not in their place move, so a field in another row keeps the focus and an unfinished word.
    wanted.forEach((row, i) => {
      if (element.children[i] !== row) element.insertBefore(row,element.children[i] ?? null);
    });
    element.scrollTop = scroll;
    if (active?.isConnected) active.focus({preventScroll:true});
  }
  return {paint,isEditing:() => !!editing};
};
module.exports.partsOf = partsOf;
