// Each menu and each short window of a phone is a sheet: it comes from below and takes the whole width. A press above it, a pull down and
// the back of the phone close it. A place that opens a menu calls open() and close(), and on a computer both do nothing.
const {isPhone,page,scale} = require('phone/index');
const LEAVE = 200; // ms, as in sheet-styles.js
const DECIDE = 6,FAR = 90; // px until the direction is clear, and until the sheet goes
const FLICK = .5; // px per ms

// The sheets of all chats and of the window, in their order. The window gives each one an entry in its history, see phone/window.js.
const sheets = page.phoneSheets ??= [];
const tell = () => page.dispatchEvent(new page.Event('phone-sheets'));

function addStyles(root) {
  const place = root.head ?? root;
  if (place.querySelector('[data-phone-sheets]')) return;
  const style = Object.assign(document.createElement('style'),{textContent:require('phone/sheet-styles')});
  style.dataset.phoneSheets = '';
  place.append(style);
}
/** A chat and the list have the size of a phone already. The window around them has not, and its menus need it. */
function fitSize(element) {
  let zoom = 1;
  for (let part = element.parentNode; part; part = part.host ?? part.parentNode) if (part.nodeType === 1) zoom *= getComputedStyle(part).zoom || 1;
  if (zoom < scale) element.style.zoom = scale;
}
/** The finger pulls the sheet down. What scrolls in it does so first. */
function follow(element) {
  let from,way;
  const isScrolled = path => path.slice(0,path.indexOf(element) + 1).some(part => part.scrollTop > 0);
  element.addEventListener('touchstart',event => {
    way = 0;
    const [{clientX,clientY}] = event.touches,path = event.composedPath();
    const isFree = event.touches.length === 1 && !isScrolled(path) && !path[0].closest?.('input[type=range],canvas');
    from = isFree ? {x:clientX,y:clientY,at:event.timeStamp} : undefined;
  },{passive:true});
  element.addEventListener('touchmove',event => {
    if (!from) return;
    const [{clientX,clientY}] = event.touches,down = clientY - from.y;
    if (!way) {
      if (Math.max(Math.abs(down),Math.abs(clientX - from.x)) < DECIDE) return;
      if (down < Math.abs(clientX - from.x)) {
        from = undefined;
        return;
      }
    }
    way = Math.max(1,down);
    if (event.cancelable) event.preventDefault();
    // No state: a state has no finger.
    element.style.setProperty('--pulled',way / (element.currentCSSZoom || 1) + 'px');
  },{passive:false});
  function end(event) {
    if (!from || !way) return;
    const speed = way / (event.timeStamp - from.at),goes = event.type === 'touchend' && (way > FAR || speed > FLICK);
    from = undefined;
    const isOpen = () => sheets.find(sheet => sheet.element === element);
    if (goes) isOpen()?.close();
    // A sheet that still works can stay.
    // No state: a state has no finger.
    if (!goes || isOpen()) element.style.removeProperty('--pulled');
  }
  element.addEventListener('touchend',end);
  element.addEventListener('touchcancel',end);
}
const followed = new WeakSet();
/** A panel that can move holds even a fixed part in its own box. */
const isInPanel = element => !!element.closest('#documents,#activity,#panelHeader');

/** A modal dialog. It has its own shade, and a viewer with the class `whole` keeps the whole page. */
exports.openDialog = function openDialog(dialog) {
  if (!isPhone) return;
  if (!dialog.matches('.whole')) {
    addStyles(dialog.getRootNode());
    fitSize(dialog);
    dialog.classList.add('phone-sheet');
  }
  const sheet = {element:dialog,close:() => dialog.close()};
  sheets.push(sheet);
  dialog.addEventListener('close',() => {
    sheets.splice(sheets.indexOf(sheet),1);
    tell();
  },{once:true});
  tell();
};

/** Puts a part over all that is open, also over another sheet and over a panel that moves. */
function raise(part) {
  if (!part.isConnected) document.body.append(part);
  part.popover ??= 'manual';
  if (part.matches(':popover-open')) part.hidePopover();
  part.showPopover();
}

/** element: the menu, which its owner shows. close(): its owner closes it. */
exports.open = function open(element, close) {
  if (!isPhone || sheets.some(sheet => sheet.element === element)) return;
  addStyles(element.getRootNode());
  if (!followed.has(element)) {
    followed.add(element);
    follow(element);
  }
  const shade = document.createElement('div');
  shade.className = 'phone-shade';
  fitSize(element);
  shade.addEventListener('click',() => close());
  const wasPopover = !!element.popover,isOver = wasPopover || isInPanel(element) || sheets.some(sheet => sheet.element.ownerDocument === document);
  if (!isOver) element.before(shade);
  element.classList.add('phone-sheet');
  element.style.removeProperty('--pulled');
  if (isOver) [shade,element].forEach(raise);
  sheets.push({element,shade,close,isOver,wasPopover});
  tell();
};

/** The owner calls this before it hides or clears the menu, so that a picture of it can go down. */
exports.close = function close(element) {
  const at = sheets.findIndex(sheet => sheet.element === element);
  if (at < 0) return;
  const [{shade,isOver,wasPopover}] = sheets.splice(at,1),leaving = element.cloneNode(true);
  for (const part of [leaving,...leaving.querySelectorAll('[id],[name]')]) {
    part.removeAttribute('id');
    part.removeAttribute('name');
  }
  const texts = element.querySelectorAll('textarea');
  leaving.querySelectorAll('textarea').forEach((field, at) => {field.value = texts[at].value});
  leaving.inert = true;
  leaving.removeAttribute('popover');
  leaving.style.display = getComputedStyle(element).display;
  for (const part of [leaving,shade]) part.classList.add('leaves');
  if (isOver) raise(leaving);
  else element.after(leaving);
  if (isOver && !wasPopover) element.removeAttribute('popover');
  element.classList.remove('phone-sheet');
  element.style.removeProperty('--pulled');
  setTimeout(() => {
    leaving.remove();
    shade.remove();
  },LEAVE);
  tell();
};
