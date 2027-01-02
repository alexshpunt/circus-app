// The message field inside another block, such as a question of the agent. Everything that the user can do in the message field
// works here too: files, a recording and the buttons of extensions, such as the emoji. It keeps nothing: `changed` gets what
// the user typed or attached, as {text, files, isRecording}, and `paint` shows it. Without files it is text-field.js.
/**
 * voice: see speech/voice-note.js, and tools: see message-tools.js. A page without a chat has neither.
 * receiveFiles(files): takes the files in place of the chat. A recording then becomes words, see speech/words-only.js. look: see text-field.js.
 */
module.exports = function createAnswerField({draftEditor,composerIcon,textIcon,autoGrow,changed,receiveFiles,voice,tools,look}) {
  const field = Object.assign(document.createElement('textarea'),{rows:1});
  const upload = Object.assign(document.createElement('input'),{type:'file',multiple:true,hidden:true});
  const plus = Object.assign(document.createElement('button'),{type:'button',className:'iconbtn attach',title:'Add file',innerHTML:composerIcon('plus')});
  plus.setAttribute('aria-label','Add file');
  let files = [],measured;
  const report = next => {
    files = next;
    changed({text:field.value,files,isRecording:own.isRecording()});
  };
  const own = require('editor/text-field')({field,textIcon,voice,tools,look,attach:receive,changed:() => report(files),
    target:receiveFiles ? undefined : () => ({get attachments() { return files; },set attachments(next) { report(next); }})});
  const {element,composer,focus} = own;
  const shelf = draftEditor.attachmentShelf({remove:index => report(files.filter((_,i) => i !== index))});
  own.row.prepend(plus);
  composer.append(upload);
  element.prepend(shelf.element);

  function receive(list) {
    // A report decodes pictures locally instead of putting them in the chat.
    if (receiveFiles) receiveFiles([...list]);
    else report([...files,...[...list].map(draftEditor.attachFile)]);
    focus();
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
  new ResizeObserver(() => {if (element.isConnected) autoGrow?.(field)}).observe(element);

  return {
    element,focus,finish:own.finish,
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
