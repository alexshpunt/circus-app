function create(tag, properties = {}, ...children) {
  const node = Object.assign(document.createElement(tag),properties);
  node.append(...children);
  return node;
}
/** title: also the name of a button without words. */
function button(className, text, press, title = '') {
  const node = create('button',{type:'button',className,textContent:text,title});
  node.addEventListener('click',press);
  return node;
}
/** markup: an icon of Circus. */
const drawing = markup => document.createRange().createContextualFragment(markup);
/** The cross of a question: it goes away without an answer, and the agent hears nothing. */
function closeButton(kit, press) {
  const close = button('icon-button ask-close','',press,'Close. The question stays in the chat');
  close.append(drawing(kit.cross));
  return close;
}
const count = (number, word) => `${number} ${word}${number === 1 ? '' : 's'}`;
const fileName = path => path.split(/[\\/]/).pop();

module.exports = {create,button,drawing,closeButton,count,fileName};
