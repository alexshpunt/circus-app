/** An element with its properties and children. */
exports.create = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag),props);
  node.append(...children);
  return node;
};
exports.button = (className, text, press, title = '') => exports.create('button',{type:'button',className,textContent:text,title,onclick:press});
/** The yes or no of the settings. text: the words next to it, or none when the row has them. */
exports.check = ({text = '',label = text,title = '',checked,change}) => {
  const box = exports.create('input',{type:'checkbox',checked,ariaLabel:label,onchange:() => change(box.checked)});
  return exports.create('label',{className:'settings-switch',title},box,...text ? [exports.create('span',{textContent:text})] : []);
};
