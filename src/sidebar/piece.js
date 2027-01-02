let piece;
const createCardActions = require('card-actions');
/** A card next to a row for one thing of its project or chat. content: HTML or an element. keep() can refuse to close the card, undo() runs on Cancel and Escape. */
function openPiece(item, {label,content,keep = () => true,undo = () => {}}) {
  closePiece();
  const box = document.createElement('div');
  box.className = 'confirm piece card-form';
  // A press on the card itself keeps the focus in it.
  box.tabIndex = -1;
  box.setAttribute('role','dialog');
  box.setAttribute('aria-label',label+': '+item.name);
  if (content instanceof Node) box.append(content);
  else box.innerHTML = content;
  // The user has just chosen this one thing, so its name says nothing new. It stays for a screen reader.
  box.querySelector('legend')?.classList.add('sr-only');
  const cancel = () => {undo(); closePiece(true)},apply = () => {if (keep()) closePiece(true)};
  box.append(createCardActions({cancel,apply}));
  standCard(box,item);
  piece = {box,item};
  box.addEventListener('focusout',event => {
    if (piece?.box === box && !box.contains(event.relatedTarget) && keep()) closePiece();
  });
  box.addEventListener('keydown',event => {
    event.stopPropagation();
    if (event.isComposing || !['Enter','Escape'].includes(event.key)) return;
    // Enter on a button of the card presses it.
    if (event.key === 'Enter' && event.target.closest('button')) return;
    event.preventDefault();
    if (event.key === 'Escape') cancel();
    else apply();
  });
  return box;
}
function closePiece(back) {
  if (!piece) return;
  const {box,item} = piece;
  piece = null;
  sheet.close(box);
  box.remove();
  if (back) focusBack(box,item);
}
