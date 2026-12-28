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
/** Whether the element is in a part of the view that has these keys itself. The view can have the class of such a part too. */
function isInside(view, element, parts) {
  const part = element.closest(parts);
  return !!part && part !== view && view.contains(part);
}
const count = (number, word) => `${number} ${word}${number === 1 ? '' : 's'}`;
const fileName = path => path.split(/[\\/]/).pop();

module.exports = {create,button,drawing,isInside,count,fileName};
