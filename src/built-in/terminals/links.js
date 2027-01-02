// The web addresses and files in the output of a terminal: those that stand there as text, and those that a program put behind other words.
// Nothing looks for them until the pointer comes, so a noisy program costs nothing. And a long address that the terminal broke into
// several rows is whole, also when its last part came later.
const {pathIn,pathOf,createLook} = require('./paths');
const ADDRESS = /\bhttps?:\/\/[^\s<>"'`{}|\\^\u2500-\u259f]+/gi;
// A sentence or a list goes on behind the address.
const TAIL = /[.,;:!?*]+$/;
const PAIRS = {')':'(',']':'['};
/** More rows than this are no address, but one endless line of data. */
const MOST_ROWS = 40;

const count = (text, sign) => text.split(sign).length - 1;
/** Takes off what belongs to the text around the address, such as the bracket of (https://example.com). */
function trimmed(address) {
  for (;;) {
    const last = address.at(-1),isAlone = PAIRS[last] && count(address,last) > count(address,PAIRS[last]);
    const next = isAlone ? address.slice(0,-1) : address.replace(TAIL,'');
    if (next === address) return address;
    address = next;
  }
}

/** The line around this row: [{row, col, width, sign, uri}], over all rows that the terminal made of it. */
function lineAt(bridge, row) {
  const past = bridge.getScrollbackCount(),rows = past + bridge.getRows();
  const aboutRow = at => at < past ? bridge.getScrollbackRowMetadata(past - 1 - at) : bridge.getRowMetadata(at - past);
  const goesOn = at => at >= 0 && at + 1 < rows && aboutRow(at)?.wrapsToNext;
  let first = row,last = row;
  while (row - first < MOST_ROWS && goesOn(first - 1)) first--;
  while (last - row < MOST_ROWS && goesOn(last)) last++;
  const cells = [];
  for (let at = first; at <= last; at++) {
    const length = at < past ? bridge.getScrollbackLineLen(past - 1 - at) : bridge.getCols();
    for (let col = 0; col < length; col++) {
      const {char,chars,width,spacerHead,linkUri} = at < past ? bridge.getScrollbackCell(past - 1 - at,col) : bridge.getCell(at - past,col);
      if (width && !spacerHead) cells.push({row:at,col,width,sign:chars ?? String.fromCodePoint(char || 32),uri:linkUri});
    }
  }
  return cells;
}

/** What stands at a place {row, col} of the engine: {url, cells} or {names, cells}, or nothing. names: of a file, see pathIn(). */
function linkIn(bridge, {row,col}) {
  const cells = lineAt(bridge,row),at = cells.findIndex(cell => cell.row === row && col >= cell.col && col < cell.col + cell.width);
  if (at < 0) return;
  const {uri} = cells[at];
  if (uri) {
    let from = at,to = at + 1;
    while (cells[from - 1]?.uri === uri) from--;
    while (cells[to]?.uri === uri) to++;
    const own = cells.slice(from,to);
    if (!URL.canParse(uri)) return;
    return /^https?:/i.test(uri) ? {url:uri,cells:own} : /^file:/i.test(uri) ? {names:[pathOf(uri)],cells:own} : undefined;
  }
  // A sign can be longer than one unit of the text.
  const starts = [];
  let text = '';
  for (const {sign} of cells) {
    starts.push(text.length);
    text += sign;
  }
  const between = (from, to) => cells.filter((_, one) => starts[one] >= from && starts[one] < to);
  for (const {0:found,index} of text.matchAll(ADDRESS)) {
    const url = trimmed(found),end = index + url.length;
    if (starts[at] >= index && starts[at] < end && URL.canParse(url)) return {url,cells:between(index,end)};
  }
  const path = pathIn(text,starts[at]);
  return path && {names:path.names,cells:between(path.from,path.to)};
}

/**
 * Lets the user open the links: a press as in the chat, with Ctrl in the browser of the system, and the right button for the menu.
 * A program that takes the mouse gets each press without Ctrl. stage: the element around host, the one of the engine.
 * links: see circus.links. terminal(): as in chat.terminals. signal: ends it. Returns {refresh()}: the output or its place changed.
 */
module.exports = function followLinks({stage,host,engine,links,terminal,signal}) {
  const {bridge} = engine,marks = [];
  const look = createLook({files:links.files,terminal,changed:refresh});
  let pointer,waits = false;
  function partAt({target,clientX,ctrlKey,metaKey}) {
    const place = target instanceof Element && engine.renderer.positionAt(target,clientX,engine._charWidth);
    if (!place) return;
    const isForProgram = bridge.mouseTracking() && place.row >= bridge.getScrollbackCount();
    return isForProgram && !ctrlKey && !metaKey ? undefined : linkIn(bridge,place);
  }
  /** As linkIn(), but only with a file that is there: {file, cells}. */
  function linkAt(event) {
    const part = partAt(event);
    if (!part?.names) return part;
    const {file} = look(part.names);
    return file && {file,cells:part.cells};
  }
  function mark(link) {
    marks.splice(0).forEach(one => one.remove());
    host.classList.toggle('over-link',!!link);
    if (!link) return;
    const outer = host.getBoundingClientRect(),width = engine._charWidth;
    for (const {row,element} of engine.renderer.searchRows()) {
      const own = link.cells.filter(cell => cell.row === row);
      if (!own.length) continue;
      const box = element.getBoundingClientRect(),line = Object.assign(document.createElement('div'),{className:'term-link-line'});
      const last = own.at(-1);
      Object.assign(line.style,{left:box.left - outer.left + host.scrollLeft + own[0].col * width + 'px',top:box.top - outer.top + host.scrollTop + 'px',
        width:(last.col + last.width - own[0].col) * width + 'px',height:box.height + 'px'});
      marks.push(line);
    }
    host.append(...marks);
  }
  // The engine draws with the next frame.
  function refresh() {
    if (!pointer || waits) return;
    waits = true;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      waits = false;
      if (signal.aborted || !pointer) return;
      const target = document.elementFromPoint(pointer.clientX,pointer.clientY);
      mark(target && host.contains(target) && linkAt({...pointer,target}));
    }));
  }
  const listen = (place, name, run) => place.addEventListener(name,run,{capture:true,signal});
  const take = event => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  listen(stage,'pointermove',event => {
    const {clientX,clientY,ctrlKey,metaKey,buttons} = event;
    pointer = {clientX,clientY,ctrlKey,metaKey};
    // A pressed button selects a text.
    mark(!buttons && linkAt(event));
  });
  listen(stage,'pointerleave',() => {
    pointer = undefined;
    mark();
  });
  for (const name of ['keydown','keyup']) listen(document,name,({key,ctrlKey,metaKey}) => {
    // No state: a held key shows nothing of its own, see checks/terminal-mouse.cjs.
    if (!pointer || !['Control','Meta'].includes(key)) return;
    Object.assign(pointer,{ctrlKey,metaKey});
    refresh();
  });
  // The program must not see the half of a press that opens a link.
  listen(stage,'mousedown',event => { if (!event.button && (event.ctrlKey || event.metaKey) && linkAt(event)) take(event); });
  listen(stage,'click',event => {
    if (event.button || event.detail > 1 || event.shiftKey || event.altKey || engine.getSelectionText()) return;
    const link = linkAt(event);
    if (!link) {
      // A finger comes without a move before it, so the disk has no answer yet.
      const {names} = partAt(event) ?? {};
      if (names) look(names).done?.then(file => { if (file && !signal.aborted) links.files.open(file); });
      return;
    }
    take(event);
    engine.focus();
    if (link.file) links.files.open(link.file);
    else links.open(link.url,event.ctrlKey || event.metaKey);
  });
  listen(stage,'contextmenu',event => {
    const link = !engine.getSelectionText() && linkAt(event);
    if (!link) return;
    take(event);
    // The menu key has no pointer. Then the menu opens below the terminal.
    const place = {anchor:host,point:event.button === 2 ? {x:event.clientX,y:event.clientY} : undefined};
    if (link.file) links.files.menu(link.file,place);
    else links.menu(link.url,place);
  });
  host.addEventListener('scroll',refresh,{passive:true,signal});
  return {refresh};
};
Object.assign(module.exports,{linkIn});
