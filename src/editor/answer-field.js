// The message field inside another block, such as a question of the agent. Everything that the user can do in the message field
// works here too: files, a recording and the buttons of extensions, such as the emoji. It keeps nothing: `changed` gets what
// the user typed or attached, as {text, files, isRecording}, and `paint` shows it.
/**
 * voice: see speech/voice-note.js, and tools: see message-tools.js. A page without a chat has neither.
 * receiveFiles(files): takes the files in place of the chat.
 */
module.exports = function createAnswerField({draftEditor,composerIcon,textIcon,autoGrow,changed,receiveFiles,voice,tools}) {
  const field = Object.assign(document.createElement('textarea'),{className:'answer-input',rows:1});
  const upload = Object.assign(document.createElement('input'),{type:'file',multiple:true,hidden:true});
  const plus = Object.assign(document.createElement('button'),{type:'button',className:'iconbtn attach',title:'Add file',innerHTML:composerIcon('plus')});
  plus.setAttribute('aria-label','Add file');
  let files = [],measured,isRecording = false;
  const report = next => {
    files = next;
    changed({text:field.value,files,isRecording});
  };
  const shelf = draftEditor.attachmentShelf({remove:index => report(files.filter((_,i) => i !== index))});
  const row = document.createElement('div'),composer = document.createElement('div'),element = document.createElement('div');
  row.className = 'crow';
  row.append(plus);
  composer.className = 'composer answer-field';
  composer.append(field,row,upload);
  element.className = 'draft-shell';
  element.append(shelf.element,composer);

  const recording = voice && require('speech/voice-row')({voice,icon:textIcon,label:'Voice message',keep:'Add the recording (Enter)',
    target:() => ({get attachments() { return files; },set attachments(next) { report(next); }}),changed:paintRecording});
  const mic = Object.assign(document.createElement('button'),{type:'button',className:'iconbtn plate voice-action',title:'Record a voice message',hidden:true});
  mic.setAttribute('aria-label',mic.title);
  const paintMic = () => {mic.hidden = !recording?.button()};
  /** The row of the recording stands in for the buttons, as in the message field. */
  function paintRecording() {
    const phase = recording.phase(),hadFocus = element.contains(document.activeElement);
    composer.classList.toggle('recording',!!phase);
    composer.classList.toggle('blank',!!phase && !field.value);
    field.inert = !!phase;
    paintMic();
    // A recording counts as content, so that Send works while the user speaks.
    isRecording = ['recording','working'].includes(phase);
    report(files);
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
  }
  if (tools) {
    const own = document.createElement('span');
    row.append(own);
    tools.addField({row:own,attach:receive,canWrite:() => !field.inert,paint:paintMic,insert(text) {
      field.setRangeText(text,field.selectionStart,field.selectionEnd,'end');
      report(files);
      field.focus({preventScroll:true});
    }});
  }
  row.append(mic);
  paintMic();

  function receive(list) {
    // A report decodes pictures locally instead of putting them in the chat.
    if (receiveFiles) receiveFiles([...list]);
    else report([...files,...[...list].map(draftEditor.attachFile)]);
    field.focus({preventScroll:true});
  }
  function take(event, data) {
    if (!data?.files.length) return;
    event.preventDefault();
    event.stopPropagation();
    receive(data.files);
  }
  plus.addEventListener('click',() => upload.click());
  upload.addEventListener('change',() => {
    receive(upload.files);
    upload.value = '';
  });
  field.addEventListener('input',() => report(files));
  element.addEventListener('paste',event => take(event,event.clipboardData));
  element.addEventListener('dragover',event => {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    event.stopPropagation();
    composer.classList.add('receiving');
  });
  element.addEventListener('dragleave',event => {
    if (!element.contains(event.relatedTarget)) composer.classList.remove('receiving');
  });
  element.addEventListener('drop',event => {
    composer.classList.remove('receiving');
    take(event,event.dataTransfer);
  });
  // A field has no height before it is on the page.
  new ResizeObserver(() => {
    if (element.isConnected) autoGrow?.(field);
    // The block is gone, so no microphone stays open.
    else recording?.leave();
  }).observe(element);

  return {
    element,focus:() => field.focus({preventScroll:true}),
    /** Ends a recording before the content goes. Resolves with false when it got lost: the field says why. */
    finish:async () => !recording || recording.ready(),
    /** The files as Markdown. */
    write:voice?.writeAll,
    /** files: the references of the attachments. */
    paint({text,files:next,placeholder}) {
      files = next;
      shelf.paint(files);
      if (field.value !== text) field.value = text;
      field.placeholder = placeholder;
      field.setAttribute('aria-label',placeholder);
      // To measure the height lays out the whole chat, and a chat can have many fields. So only new words are measured.
      // The field itself has what the user typed already, so it cannot tell if the words are new.
      const words = JSON.stringify([text,placeholder]);
      if (words === measured) return;
      measured = words;
      autoGrow?.(field);
    }
  };
};
