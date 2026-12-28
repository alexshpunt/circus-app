// Drags a tab to another place: the tabs of the chats in the window and the tabs of a side panel.
module.exports = function createTabDrag({area,selector,idOf,page,root,body,describe,drop,join}) {
  let moving;
  function press(event) {
    const tab = event.target.closest(selector);
    if (!tab || event.button !== 0 || !event.isPrimary || event.target.closest('.dismiss')) return;
    moving = {tab,id:idOf(tab),x:event.clientX,y:event.clientY,pointer:event.pointerId};
    // A quick hand is out of the area before the tab has the pointer.
    page.addEventListener('pointermove',move);
    page.addEventListener('pointerup',release);
  }
  function release(event) {
    if (moving?.pointer === event.pointerId) finish(true);
  }
  function move(event) {
    if (moving?.pointer !== event.pointerId) return;
    if (!moving.active) {
      if (Math.hypot(event.clientX-moving.x,event.clientY-moving.y) < 5) return;
      moving.active = true;
      moving.tab.setPointerCapture(event.pointerId);
      moving.tab.classList.add('dragged');
      body.classList.add('moving-tab');
      page.addEventListener('keydown',cancel,true);
    }
    drop.ghost(describe(moving.id),event.clientX,event.clientY);
    moving.target = drop.hint(event.clientX,event.clientY,moving.id);
  }
  function finish(commit) {
    if (!moving) return;
    const {active,tab,id,target,pointer} = moving;
    moving = null;
    page.removeEventListener('pointermove',move);
    page.removeEventListener('pointerup',release);
    if (!active) return;
    if (tab.hasPointerCapture(pointer)) tab.releasePointerCapture(pointer);
    tab.classList.remove('dragged');
    body.classList.remove('moving-tab');
    page.removeEventListener('keydown',cancel,true);
    drop.ghost();
    drop.clearHint();
    // The click that follows the drag is not a click on the tab.
    root.addEventListener('click',stopClick,{capture:true,once:true});
    page.setTimeout(() => root.removeEventListener('click',stopClick,true));
    if (commit && target) join(id,target);
  }
  const stopClick = event => event.stopPropagation();
  function cancel(event) {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    finish(false);
  }
  area.addEventListener('pointerdown',press);
  area.addEventListener('pointercancel',() => finish(false));
  area.addEventListener('lostpointercapture',event => {if (event.target === moving?.tab) finish(false)});
};
