// Show what the person has just opened with the smallest scroll that does it. Nothing moves when it
// already fits. The clicked header never leaves the view: a block that is too tall starts at the top.
// Call this only after an action of the person, never for work that opens or grows by itself.
const gap = 8;
const duration = 180;
let stop;

// The scrolling areas around an element, from the inside out, also through a shadow root.
function scrollersOf(el) {
  const found = [];
  const outer = node => node.parentElement || node.getRootNode().host;
  for (let node = outer(el); node; node = outer(node)) {
    if (node.scrollHeight > node.clientHeight+1 && /auto|scroll/.test(getComputedStyle(node).overflowY)) found.push(node);
  }
  return found;
}

// The rows of open steps around the header stay at the top of the view and cover what is below them.
function pinnedHeight(header) {
  let height = 0;
  for (let el = header.parentElement?.parentElement; el; el = el.parentElement) {
    const row = el.matches('details[open]') && el.firstElementChild;
    if (row && getComputedStyle(row).position === 'sticky') height += row.getBoundingClientRect().height;
  }
  return height;
}

function planMoves(header,block,scrollers) {
  let {top} = header.getBoundingClientRect();
  let {bottom} = block.getBoundingClientRect();
  const moves = [];
  let pinned = pinnedHeight(header);
  for (const el of scrollers) {
    const box = el.getBoundingClientRect();
    const scale = box.height/el.offsetHeight || 1;
    // The scroll padding is the part under the floating composer.
    const covered = parseFloat(getComputedStyle(el).scrollPaddingBottom) || 0;
    const start = box.top+el.clientTop*scale+pinned;
    const end = start-pinned+(el.clientHeight-covered)*scale;
    pinned = 0;
    const room = top-start-gap;
    const wanted = top < start ? room : Math.max(0,Math.min(bottom+gap-end,room));
    const by = Math.max(-el.scrollTop,Math.min(wanted/scale,el.scrollHeight-el.clientHeight-el.scrollTop));
    if (Math.abs(by) >= 1) moves.push({el,by,from:el.scrollTop,at:el.scrollTop});
    top -= by*scale;
    // The next area can show only the part that this one shows.
    bottom = Math.min(bottom-by*scale,box.bottom);
  }
  return moves;
}

function reveal(header,block = header,{hold = false} = {}) {
  stop?.();
  if (!header.isConnected) return;
  const scrollers = scrollersOf(header);
  // Following the latest content would push the opened block out of the view. A scroll event comes
  // after its scroll, so "revealing" ends a little later than the movement.
  for (const el of scrollers) {
    el.revealing = true;
    if (hold) el.follow = false;
  }
  const moves = planMoves(header,block,scrollers);
  const inputs = ['wheel','pointerdown','touchstart','keydown'];
  const time = matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : duration;
  const started = performance.now();
  let request;
  const finish = () => {
    cancelAnimationFrame(request);
    for (const name of inputs) removeEventListener(name,finish,true);
    stop = null;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!stop) for (const el of scrollers) el.revealing = false;
    }));
  };
  const step = now => {
    const part = time ? Math.min(1,Math.max(0,now-started)/time) : 1;
    for (const move of moves) {
      // Older turns can come in front meanwhile and move the area too.
      move.from += move.el.scrollTop-move.at;
      move.el.scrollTop = move.from+move.by*(1-(1-part)**3);
      move.at = move.el.scrollTop;
    }
    if (part < 1) request = requestAnimationFrame(step);
    else finish();
  };
  stop = finish;
  for (const name of inputs) addEventListener(name,finish,{capture:true,passive:true});
  if (moves.length) step(started);
  else finish();
}

// Every <details> that the person opens or closes in this root.
function watch(root) {
  root.addEventListener('click',event => {
    const header = event.target.closest('summary,button,a');
    if (!header?.matches('summary')) return;
    const block = header.parentElement;
    block.addEventListener('toggle',() => reveal(header,block.open ? block : header,{hold:block.open}),{once:true});
  },true);
}

module.exports = {reveal,watch};
