// Text inputs also match :focus-visible after a click or autofocus.
// The chat and the window with the sidebar have separate event roots.
module.exports = function fieldFocus(root) {
  root.addEventListener('keydown', event => {
    if (event.key === 'Tab') root.classList.add('tab-focus');
  }, true);
  root.addEventListener('pointerdown', () => root.classList.remove('tab-focus'), true);
};
