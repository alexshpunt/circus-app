// The field of a free text with its tools: the microphone, the row of a recording and the buttons of extensions, such as the
// emoji. By itself it holds only text, so a recording becomes its words. With a target it is the base of answer-field.js,
// where recordings and files belong to a message.
const isShown = element => element.checkVisibility();

/** Puts a text at the cursor, as if the user typed it. */
function insert(field, text) {
  field.setRangeText(text,field.selectionStart,field.selectionEnd,'end');
  for (const type of ['input','change']) field.dispatchEvent(new Event(type,{bubbles:true}));
}
function insertWords(field, words) {
  const before = field.value.slice(0,field.selectionStart),after = field.value.slice(field.selectionEnd);
  insert(field,(/\S$/.test(before) ? ' ' : '') + words + (/^\S/.test(after) ? ' ' : ''));
}
// A label around the field also holds the names of the buttons.
function nameField(field) {
  const title = field.closest('label')?.firstElementChild;
  if (title && !field.hasAttribute('aria-label')) field.setAttribute('aria-label',title.textContent);
}

/**
 * field: a textarea. If it is on the page already, the element takes its place, and its value and events stay as they are.
 * voice: see speech/voice-note.js, or speech/words-only.js without a target. tools: see message-tools.js. A page without a
 * chat has neither. target(): the object that gets recordings into its `attachments`. attach(files): the field takes files.
 * changed(): a recording began or ended. look: the class of the round buttons.
 */
module.exports = function createTextField({field,textIcon,voice,tools,target,attach,changed,look = 'plate'}) {
  const row = document.createElement('div'),composer = document.createElement('div'),element = document.createElement('div');
  nameField(field);
  row.className = 'crow';
  composer.className = `composer answer-field${attach ? '' : ' only-text'}`;
  element.className = 'draft-shell';
  field.classList.add('answer-input');
  field.replaceWith(element);
  composer.append(field,row);
  element.append(composer);

  const [title,keep] = target ? ['Record a voice message','Add the recording (Enter)'] : ['Dictate','Turn into text (Enter)'];
  const recording = voice && require('speech/voice-row')({voice,icon:textIcon,label:target ? 'Voice message' : 'Dictation',keep,look,
    target,words:target ? undefined : words => {if (words) insertWords(field,words)},changed:paintRecording});
  const mic = Object.assign(document.createElement('button'),{type:'button',className:`iconbtn ${look} voice-action`,title,hidden:true});
  mic.setAttribute('aria-label',title);
  const paintMic = () => {mic.hidden = !recording?.button()};
  const focus = () => field.focus({preventScroll:true});
  /** The row of the recording stands in for the buttons, as in the message field. */
  function paintRecording() {
    // A dialog of the sidebar is in a shadow tree.
    const phase = recording.phase(),hadFocus = element.contains(element.getRootNode().activeElement);
    composer.classList.toggle('recording',!!phase);
    composer.classList.toggle('blank',!!phase && !field.value);
    field.inert = !!phase;
    paintMic();
    changed?.();
    if (!hadFocus) return;
    const next = {recording:'keep',working:'drop',failed:'again'}[phase];
    (next ? recording.row.querySelector(`[data-voice=${next}]`) : field).focus({preventScroll:true});
  }
  if (recording) {
    mic.innerHTML = textIcon('mic');
    mic.addEventListener('click',recording.start);
    composer.append(recording.row);
    element.addEventListener('keydown',event => {
      if (event.key !== 'Escape' || !recording.cancel()) return;
      event.preventDefault();
      // Escape in the chat stops the agent, and in a form it closes the form.
      event.stopPropagation();
    });
    // The block is gone, so no microphone stays open.
    new ResizeObserver(() => {if (!(target ? element.isConnected : isShown(element))) recording.leave()}).observe(element);
  }
  if (tools) {
    const own = document.createElement('span');
    row.append(own);
    tools.addField({row:own,attach,canWrite:() => !field.inert && !field.readOnly,paint:paintMic,insert(text) {
      insert(field,text);
      focus();
    }});
  }
  row.append(mic);
  paintMic();

  return {
    element,composer,row,focus,
    /** A recording counts as content, so that Send works while the user speaks. */
    isRecording:() => ['recording','working'].includes(recording?.phase()),
    /** Ends a recording before the content goes. Resolves with false when it got lost: the field says why. */
    finish:async () => !recording || recording.ready()
  };
};
