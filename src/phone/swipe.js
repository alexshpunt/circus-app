// A finger that goes sideways moves the panel. Everything that scrolls sideways itself, such as a table, comes first.
const DECIDE = 8; // px until the direction is clear
const RECENT = 100; // ms of the way that tell the speed
const FLICK = .35; // px per ms: a fast swipe goes on, also when it was short

function scrollsSideways(path, step) {
  return path.some(element => {
    if (!(element.scrollWidth > element.clientWidth + 1)) return false;
    if (!/auto|scroll/.test(element.ownerDocument.defaultView.getComputedStyle(element).overflowX)) return false;
    return step < 0 ? element.scrollLeft + element.clientWidth < element.scrollWidth - 1 : element.scrollLeft > 0;
  });
}
const OWN = 'input[type=range],canvas,.term-screen,.graph-view,.picture-page:is(.draws,.grown-big),.picture-pin,.hit,[data-drag],dialog[open],.phone-sheet,.phone-shade';

/**
 * begin(step): the finger goes to the right (1) or to the left (-1). It returns {move(share), end(goesOn)} or nothing. share: how much
 * of the width the finger went, from 0 to 1.
 */
module.exports = function watchSwipes(doc, begin) {
  const view = doc.defaultView;
  // The places are those on the screen, because the frame of a chat moves with the finger.
  let from, moves;
  function start(x, y, event) {
    from = {x,y,path:event.composedPath().filter(element => element.nodeType === 1),lately:[{x,at:event.timeStamp}]};
  }
  // Returns whether the swipe is ours.
  function move(x, y, event) {
    if (!from) return false;
    const dx = x - from.x,dy = y - from.y;
    if (!moves) {
      if (Math.max(Math.abs(dx),Math.abs(dy)) < DECIDE) return false;
      const step = Math.sign(dx),{path} = from;
      const isOurs = Math.abs(dx) > Math.abs(dy) * 1.2 && !path.some(element => element.matches(OWN)) && !scrollsSideways(path,step)
        && !(event.pointerType !== 'mouse' && doc.getSelection()?.type === 'Range');
      moves = isOurs && begin(step);
      if (!moves) {
        from = undefined;
        return false;
      }
      moves.step = step;
    }
    from.lately = [...from.lately.filter(({at}) => event.timeStamp - at < RECENT),{x,at:event.timeStamp}];
    moves.share = Math.max(0,Math.min(1,dx * moves.step / view.innerWidth));
    moves.move(moves.share);
    return true;
  }
  function end(isCancelled) {
    const ended = moves,first = from?.lately[0],last = from?.lately.at(-1);
    const speed = last?.at > first?.at ? (last.x - first.x) / (last.at - first.at) * (ended?.step ?? 0) : 0;
    from = moves = undefined;
    if (ended) ended.end(!isCancelled && (speed > FLICK || ended.share > .5 && speed > -FLICK));
    return !!ended;
  }
  doc.addEventListener('touchstart',event => {
    // A second finger is no swipe.
    if (event.touches.length > 1) return end(true);
    const [{screenX,screenY}] = event.touches;
    start(screenX,screenY,event);
  },{passive:true});
  // The browser may not scroll while the panel moves, so this listener is not passive.
  doc.addEventListener('touchmove',event => {
    const [{screenX,screenY}] = event.touches;
    if (move(screenX,screenY,event) && event.cancelable) event.preventDefault();
  },{passive:false});
  doc.addEventListener('touchend',event => {
    const [{screenX,screenY}] = event.changedTouches;
    if (moves) move(screenX,screenY,event);
    end();
  });
  doc.addEventListener('touchcancel',() => end(true));

  // On a computer the mouse is the finger.
  let swiped = false;
  doc.addEventListener('pointerdown',event => {
    swiped = false;
    if (event.pointerType === 'mouse' && event.button === 0) start(event.screenX,event.screenY,event);
  },true);
  doc.addEventListener('pointermove',event => {
    if (event.pointerType === 'mouse' && move(event.screenX,event.screenY,event)) doc.getSelection()?.removeAllRanges();
  });
  doc.addEventListener('pointerup',event => {if (event.pointerType === 'mouse') swiped = end()});
  doc.addEventListener('click',event => {
    if (!swiped) return;
    swiped = false;
    event.preventDefault();
    event.stopPropagation();
  },true);
};
