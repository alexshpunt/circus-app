// Does in the page what the user does with the mouse and the keyboard, for a state that opens only after a press.
// A place is a selector, [selector, text] when the element must have this text, label or title, or the element itself.
const LIMIT_MS = 30_000;

/** The documents that the user sees: the window, the visible chat and the pages in it. The innermost is the last one. */
function documents(own = document) {
  const inside = [...own.querySelectorAll('iframe')].filter(isVisible).map(frame => frame.contentDocument).filter(Boolean);
  return [own,...inside.flatMap(documents)];
}
function isVisible(element) {
  const {width,height} = element.getBoundingClientRect();
  return width > 0 && height > 0 && element.checkVisibility({visibilityProperty:true});
}
const clean = text => text?.replace(/\s+/g,' ').trim() ?? '';
const names = element => [element.getAttribute('title'),element.getAttribute('aria-label'),element.getAttribute('placeholder'),element.innerText].map(clean);

/** A document and the shadow roots in it. */
const rootsIn = root => [root,...[...root.querySelectorAll('*')].filter(({shadowRoot}) => shadowRoot).flatMap(({shadowRoot}) => rootsIn(shadowRoot))];
/** All visible elements at the place, those whose name is the whole text first. */
function find(place) {
  if (place.ownerDocument) return [place];
  const [selector,text] = [place].flat(),all = documents().flatMap(rootsIn).flatMap(root => [...root.querySelectorAll(selector)]).filter(isVisible);
  if (text === undefined) return all;
  const whole = all.filter(element => names(element).includes(text));
  return whole.length ? whole : all.filter(element => names(element).some(name => name.includes(text)));
}
const pause = ms => new Promise(done => setTimeout(done,ms));
/** Waits until check() gives something, and gives it back. what: for the message when it never does. */
async function until(check, what) {
  for (const end = Date.now() + LIMIT_MS; Date.now() < end; await pause(30)) {
    const found = await check();
    if (found) return found;
  }
  throw new Error('This did not come: ' + what);
}
const see = place => until(() => find(place)[0],[place].flat().join(' with the text '));
/** A short message goes away after a second. It stays here until the next press, or nobody could look at it. */
async function hold(place) {
  const element = await see(place),{ownerDocument:page} = element,kept = page.createElement('style');
  element.dataset.held = '';
  kept.textContent = '[data-held] {display:block !important}';
  page.head.append(kept);
  page.addEventListener('pointerdown',() => kept.remove(),{once:true});
  return element;
}
const gone = place => until(() => !find(place).length,'the end of ' + [place].flat().join(' with the text '));

function send(element, type, fields) {
  const {left,top,width,height} = element.getBoundingClientRect(),view = element.ownerDocument.defaultView;
  const Event = type.startsWith('pointer') ? view.PointerEvent : view.MouseEvent;
  // A tooltip distinguishes a moving pointer from a button that moved under a still pointer.
  const clientX = fields?.clientX ?? left + width / 2,clientY = fields?.clientY ?? top + height / 2;
  element.dispatchEvent(new Event(type,{bubbles:!/enter|leave/.test(type),cancelable:true,composed:true,view,detail:1,
    clientX,clientY,screenX:clientX,screenY:clientY,pointerId:1,pointerType:'mouse',isPrimary:true,...fields}));
}
async function press(place, modifiers) {
  const element = await until(() => find(place).find(found => !found.disabled),'a control that works: ' + [place].flat().join(' with the text '));
  element.scrollIntoView({block:'nearest'});
  await hover(element);
  for (const type of ['pointerdown','mousedown']) send(element,type,{buttons:1,...modifiers});
  element.closest('button,a,input,textarea,select,summary,[tabindex],[contenteditable]')?.focus({preventScroll:true});
  for (const type of ['pointerup','mouseup']) send(element,type,modifiers);
  if (modifiers) send(element,'click',modifiers);
  else element.click();
  return element;
}
async function pressRight(place) {
  const element = await see(place);
  element.scrollIntoView({block:'nearest'});
  for (const type of ['pointerdown','mousedown','pointerup','mouseup','contextmenu']) send(element,type,{button:2,buttons:2});
  return element;
}
async function hover(place) {
  const element = await see(place);
  for (const type of ['pointerover','pointerenter','mouseover','mouseenter','pointermove','mousemove']) send(element,type);
  return element;
}
/** Sets the text of a field as typing does. */
async function type(place, text) {
  const field = await see(place),view = field.ownerDocument.defaultView;
  field.focus();
  if (field.isContentEditable) field.ownerDocument.execCommand('insertText',false,text);
  else {
    field.value = text;
    field.setSelectionRange?.(text.length,text.length);
    field.dispatchEvent(new view.InputEvent('input',{bubbles:true,inputType:'insertText',data:text}));
  }
  return field;
}
/** keys: such as Escape or Control+Shift+f. Without a place the element with the focus gets it. */
async function key(keys, place) {
  const parts = keys.split('+'),name = parts.pop();
  let element = place && await see(place);
  if (!element) for (element = document.activeElement; element?.contentDocument || element?.shadowRoot?.activeElement; element = (element.contentDocument ?? element.shadowRoot).activeElement);
  const view = element.ownerDocument.defaultView,code = /^[a-z]$/i.test(name) ? 'Key' + name.toUpperCase() : name;
  for (const type of ['keydown','keyup']) element.dispatchEvent(new view.KeyboardEvent(type,{key:name,code,bubbles:true,cancelable:true,composed:true,
    ctrlKey:parts.includes('Control'),shiftKey:parts.includes('Shift'),altKey:parts.includes('Alt')}));
}
/**
 * Drags with the left button along these places of an element, each [x, y] from 0 to 1. isHeld: the button stays down.
 * A single place is a press at it.
 */
async function drag(place, points, isHeld) {
  const element = await see(place),{left,top,width,height} = element.getBoundingClientRect();
  const at = ([x,y]) => ({clientX:left + width * x,clientY:top + height * y}),target = element.ownerDocument;
  const under = point => target.elementFromPoint(at(point).clientX,at(point).clientY) ?? element;
  let first = under(points[0]);
  const both = (to, name, point, fields) => {for (const type of ['pointer' + name,'mouse' + name]) send(to,type,{...at(point),...fields})};
  both(first,'move',points[0]);
  const holders = () => [...target.querySelectorAll('*')].filter(each => each.onpointermove && each.onpointerup),before = new Set(holders());
  both(first,'down',points[0],{buttons:1});
  // A layer to draw on comes with the press and captures the pointer. An event that is not of a real mouse does not follow it.
  const holder = holders().find(each => !before.has(each));
  if (holder && !holder.contains(first)) first = holder;
  for (const point of points.slice(1)) {
    both(first,'move',point,{buttons:1});
    await pause(30);
  }
  if (isHeld) return;
  both(first,'up',points.at(-1));
  if (points.length === 1) send(first,'click',at(points[0]));
}
/** Selects a text of the page, as a drag with the mouse does. */
async function select(place, words, modifiers) {
  const element = await see(place),own = element.ownerDocument,walk = own.createTreeWalker(element,NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const from = walk.currentNode.data.indexOf(words);
    if (from < 0) continue;
    send(element,'pointerdown',{buttons:1,...modifiers});
    const range = own.createRange();
    range.setStart(walk.currentNode,from);
    range.setEnd(walk.currentNode,from + words.length);
    own.getSelection().removeAllRanges();
    own.getSelection().addRange(range);
    for (const type of ['pointerup','mouseup']) send(element,type,modifiers);
    return;
  }
  throw new Error('No such words to select: ' + words);
}

module.exports = {find,see,hold,gone,until,pause,press,pressRight,hover,type,key,drag,select};
