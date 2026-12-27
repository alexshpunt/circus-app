function create(tag, properties = {}, ...children) {
  const node = Object.assign(document.createElement(tag),properties);
  node.append(...children);
  return node;
}
/** title: also the name for a button without a text. */
function button(className, text, press, title) {
  const node = create('button',{type:'button',className,textContent:text});
  if (title) {
    node.title = title;
    node.setAttribute('aria-label',text || title);
  }
  node.addEventListener('click',press);
  return node;
}
/** markup: an icon of Circus. */
const drawing = markup => document.createRange().createContextualFragment(markup);
const count = (number, word) => `${number} ${word}${number === 1 ? '' : 's'}`;
const fileName = path => path.split(/[\\/]/).pop();

module.exports = {create,button,drawing,count,fileName};
