// The cross that takes a file out of a draft. It is the same on the shelf and in the text.
module.exports = function createRemoveCross(name,remove) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'remove-image cross-button';
  button.title = 'Remove ' + name;
  button.setAttribute('aria-label',button.title);
  button.innerHTML = require('cross').cross;
  button.addEventListener('click',remove);
  return button;
};
