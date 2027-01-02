// The one way to open a modal dialog. A press outside of it is a cancel, as Escape is: the dialog closes, and nothing of it
// is used. src/build.mjs --check refuses another showModal().
const known = new WeakSet();

const isOutside = (dialog,{target,clientX:x,clientY:y}) => {
  const {left,right,top,bottom} = dialog.getBoundingClientRect();
  return target === dialog && (x < left || x > right || y < top || y > bottom);
};
function closeOutside(dialog) {
  let began = false;
  // The press must begin and end outside. The user can select text and release the button beside the dialog.
  // An open menu in the dialog takes the first press for itself.
  dialog.addEventListener('pointerdown',event => {began = isOutside(dialog,event) && !dialog.querySelector('.pop.show')});
  dialog.addEventListener('click',event => {
    if (began && isOutside(dialog,event)) dialog.close();
    began = false;
  });
  // The dialog of a chat covers only its chat. A press elsewhere in the window, or in a real web page, comes as an event
  // that the page makes itself, see closePopups in workspace/index.js.
  dialog.ownerDocument.addEventListener('pointerdown',event => {
    if (dialog.open && !event.isTrusted && !event.composedPath().includes(dialog)) dialog.close();
  });
}

module.exports = function openModal(dialog) {
  if (!known.has(dialog)) closeOutside(dialog);
  known.add(dialog);
  dialog.showModal();
  require('phone/sheet').openDialog(dialog);
};
