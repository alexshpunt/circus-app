// Comments on lines and words of code. Changes uses it for a diff and Files for a plain file.
// A press on a line number marks the line, a drag marks more lines, a selection marks words.
const {scopeOf,codeOf,quoteOf} = require('changes/lines');

const elementOf = node => node.nodeType === 1 ? node : node.parentElement;
const sideOf = row => row.closest('.code-side')?.dataset.side;
const sameSpot = (a,b) => a.rows.join() === b.rows.join() && a.start === b.start && a.end === b.end;

// `docOf` finds the document of a line, which has its lines in `diff.rows` and its markup in `element`.
module.exports = function createLineNotes({page,docOf,fileName,notes,anchor = {},codeText = codeOf,pressed = () => false}) {
  const {annotations,show} = notes;

  // Side by side, an unchanged line is there twice.
  function rowsAt(doc,indices,side = 'new') {
    return indices.map(index => {
      const found = [...doc.element.querySelectorAll(`[data-row="${index}"]`)];
      return found.find(row => row.closest('.code-side')?.dataset.side === side) || found[0];
    });
  }
  function wordRange(row,start,end) {
    const walk = document.createTreeWalker(row.querySelector('code'),NodeFilter.SHOW_TEXT), range = new Range();
    for (let base = 0; walk.nextNode();) {
      const node = walk.currentNode, next = base + node.length;
      if (base <= start && start < next) range.setStart(node,start - base);
      if (base < end && end <= next) range.setEnd(node,end - base);
      base = next;
    }
    return range;
  }
  // Finds the elements of a note in the current layout.
  function place(note) {
    const {rows,side,start,end} = note.place;
    note.rows = rowsAt(note.doc,rows,side);
    note.target = note.rows[0];
    note.range = end ? wordRange(note.target,start,end) : null;
    return note;
  }
  function noteAt(doc,spot) {
    const rows = spot.rows.map(index => doc.diff.rows[index]);
    const words = spot.end && rows[0].text.slice(spot.start,spot.end);
    const scope = scopeOf(rows);
    return place({doc,place:{...anchor,...spot},scope,quote:words || quoteOf(rows),code:codeText(rows),messages:[],text:'',
      source:`${fileName(doc.name)} · ${scope}`});
  }
  function create(doc,spot) {
    getSelection().removeAllRanges();
    show(annotations.find(note => note.doc === doc && note.rows && sameSpot(note.place,spot)) || noteAt(doc,spot));
  }

  // The lines between two rows. Side by side these are only lines of that side.
  function between(doc,from,to) {
    const side = sideOf(from), [first,last] = [from,to].map(row => Number(row.dataset.row)).sort((a,b) => a - b);
    const other = {old:'added',new:'removed'}[side];
    return {side,rows:doc.diff.rows.slice(first,last + 1).filter(row => row.kind !== other).map(row => row.index)};
  }
  function pickLines(event,from) {
    const doc = docOf(from);
    let to = from;
    const mark = () => {
      page.querySelectorAll('.picked').forEach(row => row.classList.remove('picked'));
      const spot = between(doc,from,to);
      rowsAt(doc,spot.rows,spot.side).forEach(row => row.classList.add('picked'));
    };
    const move = moved => {
      const box = from.getBoundingClientRect();
      const row = document.elementFromPoint(box.left + 1,moved.clientY)?.closest('.code-row');
      if (row && row !== to && docOf(row) === doc && sideOf(row) === sideOf(from)) {to = row;mark()}
    };
    const stop = done => {
      page.removeEventListener('pointermove',move);
      page.onpointerup = page.onpointercancel = null;
      page.querySelectorAll('.picked').forEach(row => row.classList.remove('picked'));
      if (done) create(doc,between(doc,from,to));
    };
    event.preventDefault();
    page.setPointerCapture(event.pointerId);
    page.addEventListener('pointermove',move);
    page.onpointerup = () => stop(true);
    page.onpointercancel = () => stop(false);
    mark();
  }
  page.onpointerdown = event => {
    if (event.button !== 0) return;
    const row = event.target.closest('.code-row');
    // The text of the other side stays out of the selection.
    if (row) page.dataset.side = sideOf(row) || '';
    if (event.target.closest('.number') && row) return pickLines(event,row);
    if (!event.target.closest('button,summary')) page.addEventListener('pointerup',() => requestAnimationFrame(selected),{once:true});
  };
  page.onkeyup = event => {if (event.shiftKey && event.key.startsWith('Arrow')) selected()};

  function selected() {
    const selection = getSelection();
    if (selection.isCollapsed || !selection.toString().trim()) return;
    const range = selection.getRangeAt(0);
    if (!page.contains(range.commonAncestorContainer)) return;
    const from = elementOf(range.startContainer).closest('.code-row');
    let to = elementOf(range.endContainer).closest('.code-row');
    // A triple click ends at the start of the next line.
    if (from && to && to !== from && !range.endOffset) to = [...docOf(from).element.querySelectorAll('.code-row')].filter(row => sideOf(row) === sideOf(from) && row.compareDocumentPosition(to) & 4).at(-1);
    if (!from || !to || docOf(to) !== docOf(from)) return;
    const doc = docOf(from);
    if (from !== to) return create(doc,between(doc,from,to));
    const raw = selection.toString().replace(/\n$/,''), words = raw.trim();
    const before = new Range();
    before.selectNodeContents(from.querySelector('code'));
    if (from.querySelector('code').contains(range.startContainer)) before.setEnd(range.startContainer,range.startOffset);
    else before.collapse(true);
    const start = before.toString().length + raw.indexOf(words), index = Number(from.dataset.row);
    const whole = words === doc.diff.rows[index].text.trim();
    create(doc,{side:sideOf(from),rows:[index],...(!whole && {start,end:start + words.length})});
  }
  page.onclick = event => {
    const row = event.target.closest('.code-row');
    if (pressed(event) || !row || event.target.closest('.number') || !getSelection().isCollapsed) return;
    const hit = rect => event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
    const own = annotations.filter(note => note.doc === docOf(row));
    const note = own.find(a => a.range && [...a.range.getClientRects()].some(hit)) || own.find(a => !a.range && a.rows?.includes(row));
    if (note) show(note,true);
  };
  return {rowsAt,place,noteAt,create};
};
