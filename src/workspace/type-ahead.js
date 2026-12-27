// Text that the user types while a chat still loads, such as right after Ctrl+T. It goes to the message field of
// that chat, and Enter does not send the message of the old one.
module.exports = function createTypeAhead() {
  let text,waiting = false;
  function take(event) {
    if (!waiting || event.ctrlKey || event.altKey || event.metaKey) return;
    const {key} = event,target = event.composedPath()[0];
    // The row of the new chat in the sidebar has the focus now. A text field there keeps its keys.
    if (target.getRootNode() !== target.ownerDocument && target.matches('input,textarea')) return;
    if (key.length === 1) text += key;
    else if (key === 'Backspace') text = [...text].slice(0,-1).join('');
    else if (key !== 'Enter') return;
    event.preventDefault();
    event.stopPropagation();
  }
  return {
    listen:page => page.addEventListener('keydown',take,true),
    start() {
      if (!waiting) text = '';
      waiting = true;
    },
    // The message field has the focus by now, unless the focus stayed in the sidebar.
    finish(page) {
      if (waiting && text && page.activeElement?.matches('textarea,[contenteditable=true]')) page.execCommand('insertText',false,text);
      waiting = false;
    }
  };
};
