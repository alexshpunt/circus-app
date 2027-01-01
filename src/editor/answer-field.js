// The message field for an answer inside another block, such as a question of the agent. It has the shell, the shelf, the
// plus and the text of the message field, and takes files in the same ways. It keeps nothing: `changed` gets what the
// user typed or attached, and `paint` shows it.
module.exports = function createAnswerField({draftEditor,composerIcon,autoGrow,changed,receiveFiles}) {
  const field = Object.assign(document.createElement('textarea'),{className:'answer-input',rows:1});
  const upload = Object.assign(document.createElement('input'),{type:'file',multiple:true,hidden:true});
  const plus = Object.assign(document.createElement('button'),{type:'button',className:'iconbtn attach',title:'Add file',innerHTML:composerIcon('plus')});
  plus.setAttribute('aria-label','Add file');
  let files = [],measured;
  const report = next => {
    files = next;
    changed({text:field.value,files});
  };
  const shelf = draftEditor.attachmentShelf({remove:index => report(files.filter((_,i) => i !== index))});
  const row = document.createElement('div'),composer = document.createElement('div'),element = document.createElement('div');
  row.className = 'crow';
  row.append(plus);
  composer.className = 'composer answer-field';
  composer.append(field,row,upload);
  element.className = 'draft-shell';
  element.append(shelf.element,composer);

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
  if (autoGrow) new ResizeObserver(() => autoGrow(field)).observe(element);

  return {
    element,focus:() => field.focus({preventScroll:true}),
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
