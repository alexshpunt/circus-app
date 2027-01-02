const notice = $('#notice');
function accepts(parent,item) {
  // A clown is no part of a project.
  if (isClown(item)) return false;
  return parent && parent !== item && parent.type !== 'topic' && !ancestors(parent).includes(item);
}
let noticeTimer;
function forgetMove() {
  clearTimeout(noticeTimer);
  state.undo = null;
  notice.hidden = true;
}
// Hiding the notice resizes the tree, so wait for a drag to finish as well.
function scheduleForget() {
  clearTimeout(noticeTimer);
  if (notice.hidden) return;
  noticeTimer = setTimeout(() => {
    if (drag || notice.matches(':hover,:focus-within')) scheduleForget();
    else forgetMove();
  },5000);
}
notice.onpointerleave = notice.onfocusout = scheduleForget;
function offerUndo(undo, text) {
  state.undo = undo;
  notice.querySelector('span').textContent = text;
  notice.hidden = false;
  scheduleForget();
}
function undoMove() {
  const {restore, item, parent, before, hidden} = state.undo;
  operation('Undo');
  forgetMove();
  if (restore) return restore();
  moveItem(item,parent,before,false);
  if (!hidden) return;
  item.hidden = true;
  render();
}
function moveItem(item,parent,before,remember = true) {
  // No chat takes another one by a drag. Undo puts a helper or a fork back into the chat that it came from.
  if (remember && !accepts(parent,item)) return;
  operation('Move');
  const from = item.parent;
  const index = from.children.indexOf(item);
  const next = from.children[index+1];
  const {hidden} = item;
  if (before === item || from === parent && before === next) return hidden && show(item);
  // A drag out of Hidden puts the row in sight with all in it.
  if (isHidden(item)) unmarkInside(item);
  delete item.hidden;
  from.children.splice(index,1);
  const position = before ? parent.children.indexOf(before) : parent.children.length;
  parent.children.splice(position,0,item);
  item.parent = parent;
  for (const project of ancestors(item)) if (project.type !== 'topic') project.expanded = true;
  if (remember) {
    offerUndo({item,parent:from,before:next,hidden},from === parent ? `Reordered ${item.name}` : `Moved ${item.name} to ${parent.name}`);
  }
  render(item);
}
