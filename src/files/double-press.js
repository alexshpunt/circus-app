// A double click on a file in the tree. The first click opens the file at once, and in a narrow panel the tree
// goes away with it. So the second press can land on the page below, and it must not do anything there.
const PAUSE = 500, DISTANCE = 6;

module.exports = function doublePress({box,fileAt,run}) {
  let last;
  box.addEventListener('click',event => {
    const file = event.detail === 1 && fileAt(event.target);
    last = file && {file,x:event.clientX,y:event.clientY,at:event.timeStamp};
  },true);
  const kinds = ['mousedown','pointerup','mouseup','click','dblclick'];
  window.addEventListener('pointerdown',event => {
    const first = last;
    last = null;
    if (!first || event.button || event.timeStamp - first.at > PAUSE ||
      Math.hypot(event.clientX - first.x,event.clientY - first.y) > DISTANCE) return;
    stop(event);
    const done = () => kinds.forEach(kind => window.removeEventListener(kind,swallow,true));
    function swallow(next) {
      stop(next);
      if (next.type !== 'click') return;
      run(first.file);
      setTimeout(done);
    }
    kinds.forEach(kind => window.addEventListener(kind,swallow,true));
    window.addEventListener('pointerdown',done,{capture:true,once:true});
  },true);
  function stop(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
};
