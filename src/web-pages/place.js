// Keeps a real web page over its place in the side panel. The Windows app paints it above everything here,
// so it also gets the menus that lie over the place, and lets them show through.
// Under them lies a picture of the page: a drop preview is translucent, and a dialog dims the whole window.
const STEP = 24; // px between two looked-at points, less than the smallest menu
const LEAST = 12; // px, a line between two panes is thinner and does not cover the page
const PAUSE = 50; // ms between two looks for menus
const LINGER = 300; // ms the picture stays after the last menu, until the page is back above it
// These let the pointer through, so a look at a point does not find them.
const UNTOUCHABLE = '.drop-preview,.drop-line,.drag-ghost,.guide,#dropHint';

const visible = element => element.checkVisibility({visibilityProperty:true});

// Returns the function that takes the picture asked for with capture.
// `aside` says that the app shows the page itself, so the real one gives way at once but stays alive under a hole.
module.exports = function keepPlace(stage,{place,capture,gone,aside = () => false}) {
  const chain = documentsAround(stage);
  const outer = chain.at(-1).view;
  let shown = '',over = {covers:[],whole:false},dirty = true,looked = 0,size = '';
  let picture = 'none',leaving = 0;

  const watcher = new MutationObserver(() => {dirty = true});
  for (const {view} of chain) watcher.observe(view.document,{subtree:true,childList:true,attributes:true,attributeFilter:['class','style','hidden','open']});

  function step(now) {
    if (!stage.isConnected || chain.some(({frame}) => frame && !frame.isConnected)) {
      watcher.disconnect();
      return gone();
    }
    outer.requestAnimationFrame(step);
    const next = JSON.stringify(look(now));
    if (next === shown) return;
    shown = next;
    place(JSON.parse(next));
  }
  function look(now) {
    const box = visible(stage) && chain.every(({frame}) => !frame || visible(frame)) && boxOf(stage,chain,0);
    if (!box || box.width < 1 || box.height < 1) return {box:null};
    const scale = outer.devicePixelRatio,current = [box.left,box.top,box.width,box.height,scale].join();
    if ((dirty || current !== size) && now - looked >= PAUSE) {
      over = coversOf(stage,chain,box);
      looked = now;
      size = current;
      dirty = false;
      lay(over.whole || over.covers.length > 0);
    }
    if (over.whole && picture === 'here') return {box:null};
    if (aside()) return {box:pixels(box,scale),covers:[{...pixels(box,scale),radius:0}]};
    return {box:pixels(box,scale),covers:over.covers.map(cover => ({...pixels(cover,scale),radius:Math.round(cover.radius * scale)}))};
  }
  function lay(covered) {
    if (covered) {
      clearTimeout(leaving);
      leaving = 0;
      if (picture !== 'none') return;
      picture = 'asked';
      capture();
    } else if (picture !== 'none' && !leaving) leaving = setTimeout(() => {
      leaving = 0;
      picture = 'none';
      stage.style.backgroundImage = '';
    },LINGER);
  }
  outer.requestAnimationFrame(step);

  return async url => {
    if (picture !== 'asked') return;
    // An empty picture means that the page could not give one. A dialog still needs the page out of the way.
    if (url) {
      const image = new Image();
      image.src = url;
      await image.decode().catch(() => {});
      if (picture !== 'asked') return;
      stage.style.backgroundImage = `url(${url})`;
    }
    picture = 'here';
  };
};

// The document of the page's place, then each one around it, with the frame that holds the former.
function documentsAround(stage) {
  const chain = [];
  for (let view = stage.ownerDocument.defaultView; ; view = view.parent) {
    chain.push({view,frame:view.frameElement});
    if (view.parent === view) return chain;
  }
}
// The box of an element of the document at this level, measured in the window.
function boxOf(element,chain,level) {
  const {left,top,width,height} = element.getBoundingClientRect(),box = {left,top,width,height};
  for (const {frame} of chain.slice(level)) if (frame) {
    const around = frame.getBoundingClientRect();
    box.left += around.left + frame.clientLeft;
    box.top += around.top + frame.clientTop;
  }
  return box;
}
function pixels({left,top,width,height},scale) {
  const x = Math.round(left * scale),y = Math.round(top * scale);
  return {x,y,width:Math.round((left + width) * scale) - x,height:Math.round((top + height) * scale) - y};
}

// Everything that lies over the place. Whole: a dialog holds the window.
function coversOf(stage,chain,box) {
  const found = new Set(),covers = [];
  let whole = false;
  const add = (element,level) => {
    if (found.has(element)) return;
    found.add(element);
    const cover = boxOf(element,chain,level);
    if (Math.min(cover.width,cover.height) >= LEAST || element.matches(UNTOUCHABLE)) covers.push({...cover,radius:radiusOf(element)});
  };
  for (const [level,{view}] of chain.entries()) {
    const own = level ? chain[level - 1].frame : stage;
    const {left,top} = own.getBoundingClientRect();
    // The place starts at the same point of this document as in the window, less the frames around it.
    const start = boxOf(own,chain,level),dx = left - start.left,dy = top - start.top;
    for (const [x,y] of pointsOf(box)) {
      const hit = view.document.elementFromPoint(x + dx,y + dy);
      if (!hit || own.contains(hit)) continue;
      const cover = coverAt(hit,own,x + dx,y + dy);
      if (cover === own) continue;
      if (!cover) whole = true;
      add(cover ?? hit,level);
    }
    for (const element of view.document.querySelectorAll(UNTOUCHABLE)) if (visible(element)) add(element,level);
  }
  return {whole,covers:covers.filter(cover => cover.left < box.left + box.width && cover.left + cover.width > box.left &&
    cover.top < box.top + box.height && cover.top + cover.height > box.top)};
}
function* pointsOf({left,top,width,height}) {
  const columns = Math.max(1,Math.ceil(width / STEP)),rows = Math.max(1,Math.ceil(height / STEP));
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
    yield [left + (column + .5) * width / columns,top + (row + .5) * height / rows];
  }
}
// The whole menu around the hit element. The backdrop of a dialog answers with the dialog, which is not at this point.
function coverAt(hit,own,x,y) {
  let cover = null;
  for (let element = hit; element && !element.contains(own); element = element.parentElement) {
    const {left,top,right,bottom} = element.getBoundingClientRect();
    if (x >= left && x < right && y >= top && y < bottom && getComputedStyle(element).pointerEvents !== 'none') cover = element;
  }
  // A parent of the place at this point means that nothing lies over it.
  return cover ?? (hit.contains(own) ? own : null);
}
function radiusOf(element) {
  const view = element.ownerDocument.defaultView,zoom = Number(view.getComputedStyle(element.ownerDocument.body).zoom) || 1;
  return (parseFloat(view.getComputedStyle(element).borderTopLeftRadius) || 0) * zoom;
}
