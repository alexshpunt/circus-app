// The menu of the right button on text in a conversation.
const createContextMenu = require('context-menu');
const icon = require('action-icons');
const {selectedIn,isAt,wordAt} = require('contents/text');

module.exports = ({chat,copy,copyIcon,find}) => {
  // A long press selects text on a phone, and the phone shows its own menu there.
  if (require('phone/index').isPhone) return;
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
        {name:'Find in this chat',icon:icon('find'),key:require('shortcuts').key('find'),off:!find,run:() => find.open()}
      ];
    }
  });
};
