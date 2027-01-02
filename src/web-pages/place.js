// Keeps a real web page over its place in the side panel. The Windows app paints it above everything here,
// so it also gets the menus that lie over the place, and lets them show through.
// Under them lies a picture of the page: a drop preview is translucent, and a dialog dims the whole window.
const STEP = 24; // px between two looked-at points, less than the smallest menu
const LEAST = 12; // px, a line between two panes is thinner and does not cover the page
const PAUSE = 50; // ms between two looks for menus
const REST = 250; // ms between two looks at a place that has no box, such as the one of a closed tab
const MANY = 400; // changed elements, more of them cost as much as a look at all points
const LINGER = 300; // ms the picture stays after the last menu, until the page is back above it
// These let the pointer through, so a look at a point does not find them.
const UNTOUCHABLE = '.drop-preview,.drop-line,.drag-ghost,.guide,.tooltip,#dropHint';

const visible = element => element.checkVisibility({visibilityProperty:true});

// Returns the function that takes the picture asked for with capture.
// `aside` says that the app shows the page itself, so the real one gives way at once but stays alive under a hole.
module.exports = function keepPlace(stage,{place,capture,gone,aside = () => false}) {
  const chain = documentsAround(stage);
  const outer = chain.at(-1).view;
  let shown = '',over = {covers:[],whole:false,found:[]},dirty = true,looked = 0,size = '',moved = 0;
  let picture = 'none',leaving = 0;

  // The menus and dialogs of the window are in shadow trees. A change in one is not a change of the document around it.
  const watched = new Set(),listening = new AbortController();
  // A look at all points takes many ms, and the text of an answer changes all the time. So a change leads to one only
  // if it can lie over the place.
  const changed = new Set();
  let isTouched = false;
  function change(element) {
    if (!dirty && element?.nodeType === 1 && changed.add(element).size > MANY) lookAgain();
  }
  function lookAgain() {
    dirty = true;
    changed.clear();
  }
  const watcher = new MutationObserver(records => {
    isTouched = true;
    for (const {type,target,addedNodes} of records) {
      if (dirty) return;
      if (type === 'childList') addedNodes.forEach(change);
      // A rule of a style can also show what stands after the changed element.
      else for (let element = target; element && !dirty; element = element.nextElementSibling) change(element);
    }
  });
  function watch(root) {
    if (watched.has(root)) return;
    watched.add(root);
    watcher.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['class','style','hidden','open']});
    // A popover closes without a change of an attribute, and a drop preview glides to its place after one.
    for (const event of ['toggle','transitionend']) root.addEventListener(event,({target}) => {
      isTouched = true;
      change(target);
    },{capture:true,signal:listening.signal});
  }

  function step(now) {
    if (!stage.isConnected || chain.some(({frame}) => frame && !frame.isConnected)) {
      watcher.disconnect();
      waker.disconnect();
      listening.abort();
      return gone();
    }
    const next = JSON.stringify(look(now));
    if (stage.getClientRects().length) outer.requestAnimationFrame(step);
    else rest();
    if (next === shown) return;
    shown = next;
    place(JSON.parse(next));
  }
  // A place without a box needs no look with each picture. The observer tells at once when it has one again, but not
  // when it leaves the document.
  let resting = 0;
  const waker = new chain[0].view.IntersectionObserver(wake);
  waker.observe(stage);
  function rest() {
    lookAgain();
    resting = setTimeout(wake,REST);
  }
  function wake() {
    if (!resting) return;
    clearTimeout(resting);
    resting = 0;
    step(performance.now());
  }
  function look(now) {
    const box = visible(stage) && chain.every(({frame}) => !frame || visible(frame)) && boxOf(stage,chain,0);
    if (!box || box.width < 1 || box.height < 1) return {box:null};
    const scale = outer.devicePixelRatio,current = [box.left,box.top,box.width,box.height,scale].join();
    if (current !== size) {
      // The edge of the panel moves with each picture. Without a menu there is nothing to find until it stops.
      if (!size || over.found.length) lookAgain();
      size = current;
      moved = now;
    } else if (moved && now - moved >= PAUSE) {
      moved = 0;
      lookAgain();
    }
    if (!dirty && isTouched && (isOther() || reaches(box))) lookAgain();
    isTouched = false;
    changed.clear();
    if (dirty && now - looked >= PAUSE) {
      const roots = chain.map(({view}) => [view.document,...shadowsIn(view.document)]);
      roots.flat().forEach(watch);
      over = coversOf(stage,chain,box,roots);
      looked = now;
      dirty = false;
      lay(over.whole || over.covers.length > 0);
    }
    if (over.whole && picture === 'here') return {box:null};
    if (aside()) return {box:pixels(box,scale),covers:[{...pixels(box,scale),radius:0}]};
    return {box:pixels(box,scale),covers:over.covers.map(cover => ({...pixels(cover,scale),radius:Math.round(cover.radius * scale)}))};
  }
  // Whether something that lay over the place closed, moved or got another size.
  function isOther() {
    return over.found.some(({element,level,...before}) => {
      if (!element.isConnected || !visible(element)) return true;
      const now = boxOf(element,chain,level);
      return ['left','top','width','height'].some(side => now[side] !== before[side]);
    });
  }
  // Whether a changed element, or one in it, can lie over the place.
  function reaches(box) {
    const starts = new Map(chain.map(({view:{document}},level) => {
      const inside = document.documentElement.getBoundingClientRect(),inWindow = boxOf(document.documentElement,chain,level);
      return [document,{left:box.left - inWindow.left + inside.left,top:box.top - inWindow.top + inside.top}];
    }));
    let looks = 0;
    for (const element of changed) {
      const start = element.isConnected && !stage.contains(element) && starts.get(element.ownerDocument);
      if (!start) continue;
      for (const part of [element,...element.querySelectorAll('*')]) {
        // The backdrop of a dialog has no box of its own.
        if (part.shadowRoot || part.matches(':modal') || ++looks > MANY) return true;
        const {left,top,right,bottom} = part.getBoundingClientRect();
        if (right > start.left && left < start.left + box.width && bottom > start.top && top < start.top + box.height) return true;
      }
    }
    return false;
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

function shadowsIn(root) {
  return [...root.querySelectorAll('*')].flatMap(({shadowRoot}) => shadowRoot ? [shadowRoot,...shadowsIn(shadowRoot)] : []);
}
// The element around this one on the screen, also out of a shadow tree.
const parentOf = element => element.assignedSlot ?? element.parentElement ?? element.getRootNode().host;
// A document answers with the host of a shadow tree in place of the element in it.
function hitAt(document,x,y) {
  let hit = document.elementFromPoint(x,y);
  for (let inner; (inner = hit?.shadowRoot?.elementFromPoint(x,y)) && inner !== hit;) hit = inner;
  return hit;
}

// Everything that lies over the place. Whole: a dialog holds the window.
function coversOf(stage,chain,box,roots) {
  const seen = new Set(),found = [];
  let whole = false;
  const add = (element,level) => {
    if (seen.has(element)) return;
    seen.add(element);
    found.push({...boxOf(element,chain,level),radius:radiusOf(element),element,level});
  };
  for (const [level,{view}] of chain.entries()) {
    const own = level ? chain[level - 1].frame : stage,around = new Set();
    for (let element = own; element; element = parentOf(element)) around.add(element);
    const {left,top} = own.getBoundingClientRect();
    // The place starts at the same point of this document as in the window, less the frames around it.
    const start = boxOf(own,chain,level),dx = left - start.left,dy = top - start.top;
    for (const [x,y] of pointsOf(box)) {
      const hit = hitAt(view.document,x + dx,y + dy);
      if (!hit || own.contains(hit)) continue;
      // Something around the place at this point means that nothing lies over it.
      if (around.has(hit)) continue;
      const cover = coverAt(hit,around,x + dx,y + dy);
      if (!cover) whole = true;
      add(cover ?? hit,level);
    }
    for (const root of roots[level]) for (const element of root.querySelectorAll(UNTOUCHABLE)) if (visible(element)) add(element,level);
  }
  return {whole,found,covers:found.filter(cover => (Math.min(cover.width,cover.height) >= LEAST || cover.element.matches(UNTOUCHABLE)) &&
    cover.left < box.left + box.width && cover.left + cover.width > box.left &&
    cover.top < box.top + box.height && cover.top + cover.height > box.top)};
}
function* pointsOf({left,top,width,height}) {
  const columns = Math.max(1,Math.ceil(width / STEP)),rows = Math.max(1,Math.ceil(height / STEP));
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
    yield [left + (column + .5) * width / columns,top + (row + .5) * height / rows];
  }
}
// The whole menu around the hit element. The backdrop of a dialog answers with the dialog, which is not at this point.
function coverAt(hit,around,x,y) {
  let cover = null;
  for (let element = hit; element && !around.has(element); element = parentOf(element)) {
    const {left,top,right,bottom} = element.getBoundingClientRect();
    if (x >= left && x < right && y >= top && y < bottom && getComputedStyle(element).pointerEvents !== 'none') cover = element;
  }
  return cover;
}
function radiusOf(element) {
  return (parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0) * (element.currentCSSZoom || 1);
}
