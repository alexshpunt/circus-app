// Cancel and Apply at the end of a small card that shows each choice at once, such as the icon of a project. The look
// is that of the buttons in a dialog, so the card has the class card-form, see dialog-styles.js.
module.exports = function createCardActions({cancel,apply}) {
  const element = document.createElement('div');
  element.className = 'actions';
  element.innerHTML = `<button type="button" title="Bring back what was before (Esc)">Cancel</button>
    <button type="button" title="Keep the changes (Enter)">Apply</button>`;
  const [cancelButton,applyButton] = element.children;
  cancelButton.onclick = cancel;
  applyButton.onclick = apply;
  return element;
};
