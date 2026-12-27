// Comments on the text and the elements of a document. Review and Files use the same ones.
// A selection comments on the text. "Select element" comments on a paragraph, a title or a figure as a whole.
const STOPS = 'p,li,h1,h2,h3,pre,.brand,.page-figure';
const ELEMENTS = 'button,summary,h1,h2,h3,p,pre,li,.brand,section,blockquote,ul,.billing,.plans,.faq,.page-figure';

// `docs` gives all documents, `current` the one in the panel. `parts` are more elements to choose from,
// also those that one document has.
// `picked(value)` runs when the choice of an element starts and ends.
module.exports = function createPassages({root,inspect,docs,current,notes,panels,Pop,parts,picked = () => {},isShown = () => panels.currentPane() === root.id}) {
  const withParts = (list,doc) => [list,parts,doc.parts].filter(Boolean).join(',');
  const listening = new AbortController(),{signal} = listening;
  let picking = false, hovered;

  // A document of pages knows its text better than the selection: its lines are separate elements.
  function quoteOf(doc,target,range) {
    if (target.dataset.quote) return target.dataset.quote;
    if (doc.textOf) return doc.textOf(range || target);
    return range ? getSelection().toString() : target.innerText;
  }
  function create(target,range) {
    const doc = current(), {annotations,show} = notes, quote = quoteOf(doc,target,range).trim();
    if (!quote) return;
    const title = () => [...doc.page.querySelectorAll('h1,h2')].filter(element => element === target || element.compareDocumentPosition(target) & 4).at(-1)?.textContent;
    const scope = target.closest('[data-scope]')?.dataset.scope || title() || doc.scope || 'Brief';
    const sameStart = other => other?.startContainer === range.startContainer && other.startOffset === range.startOffset;
    const existing = annotations.find(note => note.target === target && note.quote === quote && (range ? sameStart(note.range) : !note.range));
    show(existing || {doc,target,range,scope,quote,messages:[],text:'',...(doc.placeOf && {source:doc.placeOf(scope)})});
  }
  function pick(value) {
    picking = value;
    hovered?.classList.remove('review-hover');
    hovered = null;
    root.classList.toggle('picking',value);
    inspect.setAttribute('aria-pressed',String(value));
    for (const doc of docs()) for (const element of doc.page.querySelectorAll([STOPS,doc.parts].filter(Boolean).join(','))) {
      if (value) element.tabIndex = 0;
      else element.removeAttribute('tabindex');
    }
    if (value) {
      notes.close();
      getSelection().removeAllRanges();
    }
    picked(value);
  }
  inspect.onclick = () => pick(!picking);
  function elementAt(event) {
    const target = event.target.closest(withParts(ELEMENTS,current()));
    return current().page.contains(target) ? target : null;
  }
  function hover(event) {
    hovered?.classList.remove('review-hover');
    hovered = picking && event ? elementAt(event) : null;
    hovered?.classList.add('review-hover');
  }
  function hit(event) {
    const inside = rect => event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
    return notes.annotations.find(note => note.doc === current() && note.range && [...note.range.getClientRects()].some(inside));
  }
  function selected() {
    const selection = getSelection();
    if (picking || selection.isCollapsed || !selection.rangeCount) return;
    const range = selection.getRangeAt(0).cloneRange(),{page} = current();
    // Three clicks on the last paragraph select up to the text after the page.
    if (page.contains(range.startContainer) && !page.contains(range.endContainer)) range.setEnd(page,page.childNodes.length);
    if (!page.contains(range.commonAncestorContainer) || !selection.toString().trim()) return;
    const node = range.startContainer;
    create(node.nodeType === 1 ? node : node.parentElement,range);
  }

  function watch(doc) {
    const {page} = doc, {annotations,show} = notes;
    page.onpointermove = event => {
      hover(event);
      page.classList.toggle('over-note',!picking && !!hit(event));
    };
    page.onpointerleave = () => hover();
    // A marked field does not take the keys: they start the comment.
    page.onmousedown = event => {
      if (!picking || !event.target.closest('input,textarea,select')) return;
      event.preventDefault();
      page.focus({preventScroll:true});
    };
    page.onfocusin = event => {if (picking) hover(event)};
    page.onpointerup = event => {
      if (event.button !== 0 || picking) return;
      requestAnimationFrame(() => {if (doc === current() && isShown() && !picking) selected()});
    };
    page.onkeyup = event => {if (event.shiftKey && event.key.startsWith('Arrow')) selected()};
    page.onkeydown = event => {
      if (!picking || !['Enter',' '].includes(event.key) || !elementAt(event)) return;
      event.preventDefault();
      create(elementAt(event));
    };
    page.addEventListener('click',event => {
      if (picking) {
        event.preventDefault();
        event.stopImmediatePropagation();
        const target = elementAt(event);
        if (target) create(target);
        return;
      }
      if (!getSelection().isCollapsed && page.contains(getSelection().anchorNode)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      if (event.target.closest('button,summary')) return;
      const note = hit(event) || annotations.find(entry => entry.doc === doc && !entry.range && entry.target === elementAt(event));
      if (note) show(note,true);
    },true);
  }

  document.addEventListener('pointerdown',event => {
    if (picking && !event.target.closest('.review-page,.inspect')) pick(false);
  },{capture:true,signal});
  document.addEventListener('keydown',event => {
    if (!picking || event.key !== 'Escape' || event.isComposing || !isShown() || Pop.isOpen()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    pick(false);
    inspect.focus({preventScroll:true});
  },{capture:true,signal});
  new MutationObserver(() => {if (root.hidden && picking) pick(false)}).observe(root,{attributes:true,attributeFilter:['hidden']});
  return {pick,watch,stop:() => listening.abort(),isPicking:() => picking};
};
