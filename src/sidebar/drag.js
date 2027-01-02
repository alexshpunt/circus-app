function overlay(className) {
  const element = document.createElement('div');
  element.className = className;
  element.hidden = true;
  element.setAttribute('aria-hidden','true');
  root.append(element);
  return element;
}
const guide = overlay('guide');
let drag;
let suppressClick = false;
const threshold = 5;
const autoScrollEdge = 30;
// Pointer coordinates are viewport pixels, but fixed overlays inherit the zoom of the sidebar.
let zoomed = 100;
const dragScale = () => zoomed / 100;
function inside(parent,row) {
  if (!accepts(parent,drag.item)) return;
  row.classList.add('inside');
  return {parent};
}
function insertAt(parent,before,left,right,y) {
  // A hidden row can also come back to its own place.
  if (!accepts(parent,drag.item) || before === drag.item && !drag.item.hidden) return;
  const scale = dragScale();
  Object.assign(guide.style,{left:left/scale+'px',width:(right-left)/scale+'px',top:(y/scale-1)+'px'});
  guide.hidden = false;
  return {parent,before};
}
function destination(x,y) {
  const element = root.elementFromPoint(x,y);
  // Hidden is a mark and not a place, so nothing goes there by a drag.
  if (!list.contains(element)) return;
  const empty = element.closest('.empty');
  if (empty) {
    const row = empty.closest('.entry')?.querySelector('.row');
    return row && inside(rowItem(row),row);
  }
  const rows = [...list.querySelectorAll('.row')];
  for (const row of rows) {
    const rect = row.getBoundingClientRect();
    if (y > rect.bottom+2) continue;
    return rowDestination(row,(y-rect.top)/rect.height);
  }
  const last = (list.lastElementChild ?? head).getBoundingClientRect();
  return insertAt(state.root,undefined,last.left,last.right,last.bottom+2);
}
function rowDestination(row,ratio) {
  const target = rowItem(row);
  if (target.type === 'history' || target.parked || target === drag.item) return;
  if (target === state.root) return inside(target,row);
  const rect = row.getBoundingClientRect();
  if (target.type === 'group') {
    if (ratio >= .23 && ratio <= .77) return inside(target,row);
    if (ratio > .77 && target.expanded) {
      const indent = parseFloat(view().getComputedStyle(tree).getPropertyValue('--indent'));
      return insertAt(target,target.children[0],rect.left+indent*dragScale(),rect.right,rect.bottom+2);
    }
  }
  if (ratio < .5) return insertAt(target.parent,target,rect.left,rect.right,rect.top-2);
  const siblings = target.parent.children;
  return insertAt(target.parent,siblings[siblings.indexOf(target)+1],rect.left,rect.right,rect.bottom+2);
}
function clearHints() {
  guide.hidden = true;
  nav.querySelector('.inside')?.classList.remove('inside');
}
function updateHints() {
  clearHints();
  const {x,y} = drag;
  const {item} = drag,isChat = item.type === 'topic';
  workspace.ghost({icon:isChat ? chatIcon(item) : projectIcon(projectAppearance(item)),name:item.name},x,y);
  drag.target = destination(x,y);
  // Over the workspace, a chat joins the space that is open.
  drag.place = !drag.target && isChat && x > mount.getBoundingClientRect().right ? workspace.hint(x,y,item.id) : null;
  nav.classList.toggle('invalid',!drag.target && !drag.place);
}
function autoScroll() {
  if (!drag?.active) return;
  const rect = list.getBoundingClientRect();
  const {x,y} = drag;
  if (x >= rect.left && x < rect.right && y >= rect.top && y < rect.bottom) {
    const direction = y < rect.top+autoScrollEdge ? -1 : y > rect.bottom-autoScrollEdge ? 1 : 0;
    if (direction) {
      list.scrollTop += direction*7;
      updateHints();
    }
  }
  drag.frame = view().requestAnimationFrame(autoScroll);
}
function finishDrag(commit) {
  if (!drag) return;
  const {active,item,target,place,frame,pointer} = drag;
  drag = null;
  if (!active) return;
  view().cancelAnimationFrame(frame);
  if (pointer != null && nav.hasPointerCapture(pointer)) nav.releasePointerCapture(pointer);
  $('#drag-status').textContent = commit && (target || place) ? '' : 'Drag cancelled';
  workspace.ghost();
  workspace.clearHint();
  clearHints();
  nav.classList.remove('dragging','invalid');
  tree.querySelector('.source')?.classList.remove('source');
  if (commit && target) moveItem(item,target.parent,target.before);
  else if (commit && place) workspace.join(item.id,place);
}
root.addEventListener('pointerdown',event => {
  if (drag?.keyboard) finishDrag(false);
  suppressClick = false;
  const button = event.target.closest('#tree .primary:not(.renaming)');
  if (!button || event.button !== 0 || !event.isPrimary) return;
  // No state: a state has no touch. checks/phone.cjs has it.
  if (event.pointerType === 'touch' && (isPhone || !event.target.closest('.name,svg,img'))) return;
  const item = rowItem(button);
  if (item.parked || isFixed(item) || item.type === 'history') return;
  drag = {pointer:event.pointerId,item,x:event.clientX,y:event.clientY};
});
root.addEventListener('pointermove',event => {
  if (drag?.pointer !== event.pointerId) return;
  const {clientX:x,clientY:y} = event;
  if (!drag.active) {
    if (Math.hypot(x-drag.x,y-drag.y) < threshold) return;
    nav.setPointerCapture(event.pointerId);
    suppressClick = true;
    markSource();
    drag.frame = view().requestAnimationFrame(autoScroll);
  }
  Object.assign(drag,{x,y});
  updateHints();
});
root.addEventListener('pointerup',event => {
  if (drag?.pointer === event.pointerId) finishDrag(true);
});
root.addEventListener('click',event => {
  if (suppressClick && event.detail) {
    event.preventDefault();
    event.stopPropagation();
    suppressClick = false;
  }
},true);

nav.addEventListener('lostpointercapture',event => {
  // On touch, the original label loses implicit capture when the sidebar takes over.
  if (event.target === nav && drag?.pointer === event.pointerId) finishDrag(false);
});
root.addEventListener('pointercancel',event => {
  if (drag?.pointer === event.pointerId) finishDrag(false);
});
function markSource() {
  drag.active = true;
  nav.classList.add('dragging');
  tree.querySelector(`[data-id="${drag.item.id}"]`).closest('.entry').classList.add('source');
}
root.addEventListener('keydown',event => {
  if (drag?.keyboard || (!drag && event.code === 'Space' && event.target.matches('#tree .primary'))) {
    return keyboardDrag(event);
  }
  if (drag?.active) {
    event.preventDefault();
    event.stopPropagation();
    if (event.key === 'Escape') finishDrag(false);
  }
},true);
