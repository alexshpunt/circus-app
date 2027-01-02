const backIcon = require('back-icon');

module.exports = function backButton(title, go) {
  const button = Object.assign(document.createElement('button'),{type:'button',className:'icon-button phone-back',title,innerHTML:backIcon,onclick:go});
  button.setAttribute('aria-label',title);
  return button;
};
