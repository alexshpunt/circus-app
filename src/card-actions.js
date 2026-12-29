// Cancel and Apply at the end of a small card that shows each choice at once, such as the icon of a project, or of a
// message that the user edits. name, titles: the words of the second button and the titles of both. The look
// is that of the buttons in a dialog, so the card has the class card-form, see dialog-styles.js.
module.exports = function createCardActions({cancel,apply,name = 'Apply',titles = ['Bring back what was before (Esc)','Keep the changes (Enter)']}) {
  const element = document.createElement('div');
  element.className = 'actions';
  element.innerHTML = `<button type="button" title="${titles[0]}">Cancel</button>
    <button type="button" title="${titles[1]}">${name}</button>`;
  const [cancelButton,applyButton] = element.children;
  cancelButton.onclick = cancel;
  applyButton.onclick = apply;
  return element;
};
