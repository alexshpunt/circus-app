// A finger that stays on a row or a button opens its menu, as the right button does. Android sends contextmenu by itself, an iPhone does not.
const HOLD = 450; // ms
const STILL = 10; // px that a resting finger may move
// Text stays free for the selection of the phone.
const WITH_MENU = 'button,a[href],img,summary,[role=treeitem],[role=tab],[role=option]';

module.exports = function watchLongPress(doc) {
  const view = doc.defaultView;
  if (!/iPhone|iPod/.test(view.navigator.userAgent)) return;
  let timer,from,hasOpened = false;
  const stop = () => view.clearTimeout(timer);
  doc.addEventListener('touchstart',event => {
    stop();
    hasOpened = false;
    if (event.touches.length > 1) return;
    const [{clientX,clientY}] = event.touches,[target] = event.composedPath();
    from = {clientX,clientY};
    if (!target.closest?.(WITH_MENU)) return;
    timer = view.setTimeout(() => {
      hasOpened = !target.dispatchEvent(new view.MouseEvent('contextmenu',{bubbles:true,cancelable:true,composed:true,clientX,clientY}));
    },HOLD);
  },{passive:true});
  doc.addEventListener('touchmove',({touches:[{clientX,clientY}]}) => {
    if (Math.hypot(clientX - from.clientX,clientY - from.clientY) > STILL) stop();
  },{passive:true});
  // The end of a long press is no press.
  doc.addEventListener('touchend',event => {
    stop();
    if (hasOpened && event.cancelable) event.preventDefault();
  },{passive:false});
  doc.addEventListener('touchcancel',stop);
};
