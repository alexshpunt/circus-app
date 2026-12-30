// The row above the message field with the text of an extension, while the field has a text of the user.
const {createFieldRow} = require('field-row');
const {cross} = require('cross');

/** icon: the drawing of the row. add(): the user takes the text. dismiss(): the user does not want it. */
module.exports = function createOfferedRow({icon,add,dismiss}) {
  const row = createFieldRow({opens:false});
  function addButton(className, content, title, press) {
    const button = Object.assign(document.createElement('button'),{type:'button',className,innerHTML:content,title,onclick:press});
    row.end.append(button);
    return button;
  }
  addButton('minibtn','Add to my text','Put this text below what you wrote',add);
  addButton('icon-button',cross,'Dismiss this text',dismiss).setAttribute('aria-label','Dismiss this text');
  row.element.setAttribute('role','group');
  row.element.setAttribute('aria-label','Text from an extension');
  return {
    element:row.element,
    /** Without a text the row goes away. */
    show(text) {
      row.element.hidden = !text;
      if (text) row.show({icon,name:'Text from an extension',note:text.trim()});
    }
  };
};
