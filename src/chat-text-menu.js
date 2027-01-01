// The menu of the right button on text in a conversation.
const createContextMenu = require('context-menu');
const icon = require('action-icons');
const {selectedIn,isAt} = require('contents/text');
const words = new Intl.Segmenter(undefined,{granularity:'word'});

function wordAt(chat,event) {
  const range = document.caretRangeFromPoint(event.clientX,event.clientY);
  const node = range?.startContainer;
  if (node?.nodeType !== Node.TEXT_NODE || !chat.contains(node)) return null;
  // The caret can fall on either side of the letter, or at the end of a line in empty space.
  const parts = words.segment(node.data),at = range.startOffset;
  for (const offset of [at,at - 1]) {
    const part = parts.containing(offset);
    if (!part?.isWordLike) continue;
    range.setStart(node,part.index);
    range.setEnd(node,part.index + part.segment.length);
    if (isAt(range,event)) return range;
  }
  return null;
}

module.exports = ({chat,copy,copyIcon,find}) => {
  createContextMenu({
    area:document,root:document.body,name:'chat-text-menu',
    at(event) {
      const target = event.target;
      if (event.defaultPrevented || target.isContentEditable || target.closest('a,button,input,textarea,select,img,video,audio')) return;
      if (event.type === 'keydown') {
        if (target === document.body || chat.contains(target)) return selectedIn(chat);
        return;
      }
      if (!chat.contains(target)) return;
      const selected = selectedIn(chat);
      if (isAt(selected,event)) return selected;
      const word = wordAt(chat,event);
      const selection = getSelection();
      selection.removeAllRanges();
      if (word) selection.addRange(word);
      return word || chat;
    },
    items() {
      const text = String(getSelection());
      return [
        {name:'Copy',icon:copyIcon,key:'Ctrl+C',off:!text,run:() => copy(text)},
        {name:'Select all',icon:icon('select'),run:() => getSelection().selectAllChildren(chat)},
        {name:'Find in this chat',icon:icon('find'),key:'Ctrl+F',off:!find,run:() => find.open()}
      ];
    }
  });
};
