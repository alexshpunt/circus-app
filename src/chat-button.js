// The one button at a row that leads to a chat. It has the size of each icon button and stands at the right end of the row, so
// that all of them stand below each other. The icon of the agent is in it, and the name of the chat is in its tooltip.
const esc = text => String(text).replace(/[&<>"]/g,sign => `&#${sign.charCodeAt()};`);
const titleOf = ({name,isHere,open}) => isHere ? 'This chat works on it' : open ? 'Go to the chat ' + name : name + ' works on it, and this window does not show it';

/** chat: {name, icon as HTML, isHere: the chat on the screen, open(): nothing if this window does not show it}. press: for the chat on the screen. */
const chatButton = (chat, {press,key} = {}) => {
  const title = titleOf(chat),button = Object.assign(document.createElement('button'),{type:'button',className:'icon-button chat-button',title,ariaLabel:title,innerHTML:chat.icon});
  if (key) button.dataset.key = key;
  if (chat.isHere) button.setAttribute('aria-current','true');
  button.disabled = chat.isHere ? !press : !chat.open;
  button.onclick = () => chat.isHere ? press() : chat.open();
  return button;
};

/** A row, and its buttons over its right end: the way to its page, and then the chat. The row keeps both places free, also when one is empty. */
const chatLine = (row, button, go) => {
  const line = document.createElement('div');
  line.className = 'chat-line' + (go === undefined ? '' : ' has-goto');
  line.append(row,...go ? [go] : [],...button ? [button] : []);
  return line;
};

const css = `
.chat-line {display:grid;grid-template-columns:minmax(0,1fr);align-items:center}
.chat-line>* {grid-area:1/1}
.chat-line.chat-line.chat-line>:first-child {min-width:0;padding-right:40px}
.chat-line.has-goto.has-goto.has-goto>:first-child {padding-right:68px}
.chat-line>.goto-button {justify-self:end;margin-right:35px}
.chat-line>.chat-button {justify-self:end;margin-right:5px;--plate-x:0px;--plate-y:0px}
.chat-line>.chat-button .harness {display:block;width:16px;height:16px}
/* The chat on the screen, as in the sidebar. */
.chat-line.chat-line>:first-child:has(~[aria-current=true]) {background:var(--chosen);color:var(--chosen-ink)}
`;
module.exports = {chatButton,chatLine,css};
