// A picture under the fingers of a phone. Two of them enlarge it, two quick taps too, and one moves what is enlarged. In its full size one
// finger goes to the next picture or pulls it away.
const MOST = 8,TAPPED = 2.5; // times
const TWICE = 300,NEAR = 30; // ms and px between two taps
const FAR = 70; // px until a picture goes

const middle = ([a,b = a]) => ({x:(a.clientX + b.clientX) / 2,y:(a.clientY + b.clientY) / 2});
const between = ([a,b]) => Math.hypot(a.clientX - b.clientX,a.clientY - b.clientY);

/**
 * box: takes the fingers. part(): what grows in it, or nothing. turn(step), leave(): another picture, and none. Without them, one finger
 * belongs to the box until the picture is enlarged, and also then while canMove() is false. two(): a second finger came. Returns {reset()}.
 */
module.exports = function watchPinch({box,part,turn,leave,canMove = () => true,two = () => {}}) {
  let size = 1,x = 0,y = 0,from,tapped;
  function paint() {
    const element = part();
    if (!element) return;
    const zoom = element.currentCSSZoom || 1;
    element.style.transformOrigin = '0 0';
    // What keeps its size in the picture, such as the number of a comment.
    element.style.setProperty('--grown',size);
    box.classList.toggle('grown-big',size > 1);
    element.style.transform = size === 1 && !x && !y ? '' : `translate(${x / zoom}px,${y / zoom}px) scale(${size})`;
  }
  /** The place of the picture without its change. */
  function place() {
    const {left,top,width,height} = part().getBoundingClientRect();
    return {left:left - x,top:top - y,width:width / size,height:height / size};
  }
  /** No edge comes further into the box than the picture needs. */
  function hold({left,top,width,height}) {
    const room = box.getBoundingClientRect();
    const fit = (at, long, start, space, move) => {
      const over = long * size - space;
      return over <= 0 ? start + (space - long * size) / 2 - at : Math.min(start - at,Math.max(start - over - at,move));
    };
    x = fit(left,width,room.left,room.width,x);
    y = fit(top,height,room.top,room.height,y);
  }
  function grow(next, point, rest = place(), before = {size,x,y}, now = point) {
    size = Math.max(1,Math.min(MOST,next));
    const share = size / before.size;
    x = now.x - rest.left - (point.x - rest.left - before.x) * share;
    y = now.y - rest.top - (point.y - rest.top - before.y) * share;
    if (size === 1) x = y = 0;
    else hold(rest);
    paint();
  }
  function start(touches, at) {
    from = {at,touches:touches.length,point:middle(touches),far:touches.length > 1 ? between(touches) : 0,rest:place(),before:{size,x,y},moved:0};
  }
  box.addEventListener('touchstart',event => {
    if (!part()) return;
    if (event.touches.length > 1) {
      event.preventDefault();
      two();
    }
    start([...event.touches].slice(0,2),event.timeStamp);
  },{passive:false});
  box.addEventListener('touchmove',event => {
    if (!from || event.touches.length < 2 && !(size > 1 ? canMove() : turn)) return;
    event.preventDefault();
    const touches = [...event.touches].slice(0,2),point = middle(touches);
    from.way = {x:point.x - from.point.x,y:point.y - from.point.y};
    from.moved = Math.max(from.moved,Math.hypot(from.way.x,from.way.y));
    if (touches.length > 1) {
      from.moved = Infinity;
      grow(from.before.size * between(touches) / from.far,from.point,from.rest,from.before,point);
    } else if (size > 1) {
      [x,y] = [from.before.x + from.way.x,from.before.y + from.way.y];
      hold(from.rest);
      paint();
    } else {
      // Only one direction at a time, and nothing is above.
      const isAside = Math.abs(from.way.x) > Math.abs(from.way.y);
      [x,y] = isAside ? [from.way.x,0] : [0,Math.max(0,from.way.y)];
      paint();
    }
  },{passive:false});
  function end(event) {
    if (!from) return;
    const {moved,way,touches,point} = from,rest = [...event.touches];
    from = undefined;
    // One finger stays after two, and moves the picture from there.
    if (rest.length) return start(rest.slice(0,2),event.timeStamp);
    if (size === 1 && (x || y)) {
      x = y = 0;
      paint();
      if (event.type === 'touchend' && touches === 1) {
        if (Math.abs(way.x) > Math.abs(way.y)) {
          if (Math.abs(way.x) > FAR) turn(way.x < 0 ? 1 : -1);
        } else if (way.y > FAR) leave();
      }
    }
    if (!turn) return;
    if (moved > NEAR / 3) {
      tapped = undefined;
      return;
    }
    const isSecond = tapped && event.timeStamp - tapped.at < TWICE && Math.hypot(point.x - tapped.x,point.y - tapped.y) < NEAR;
    tapped = isSecond ? undefined : {...point,at:event.timeStamp};
    if (!isSecond) return;
    event.preventDefault();
    grow(size > 1 ? 1 : TAPPED,point);
  }
  box.addEventListener('touchend',end);
  box.addEventListener('touchcancel',end);
  return {
    reset() {
      size = 1;
      x = y = 0;
      paint();
    }
  };
};
