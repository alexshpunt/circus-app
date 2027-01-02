// Comments on the text and the elements of a document. Review and Files use the same ones.
// A selection comments on the text. "Select element" comments on a paragraph, a title or a figure as a whole.
const STOPS = 'p,li,h1,h2,h3,pre';
const ELEMENTS = 'button,summary,h1,h2,h3,p,pre,li,section,blockquote,ul';

// `docs` gives all documents, `current` the one in the panel. `parts` are more elements to choose from,
// also those that one document has.
// `picked(value)` runs when the choice of an element starts and ends.
const {selectedIn,isAt,isSelecting,phone} = require('./core');

module.exports = function createPassages({root,inspect,docs,current,notes,isShown,Pop,parts,picked = () => {}}) {
  const withParts = (list,doc) => [list,parts,doc.parts].filter(Boolean).join(',');
  const listening = new AbortController(),{signal} = listening;
  let picking = false, hovered;
  // A view inside this one can have comments of its own, such as a file in the tab of an extension.
  function isOwn(node) {
    const view = (node.closest ? node : node.parentElement).closest('.takes-comments');
    return !view || view === root || !root.contains(view);
  }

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
    const scope = target.closest('[data-scope]')?.dataset.scope || title() || (doc.scope ?? doc.name);
    const sameStart = other => other?.startContainer === range.startContainer && other.startOffset === range.startOffset;
    const existing = annotations.find(note => note.doc === doc && note.target === target && note.quote === quote && (range ? sameStart(note.range) : !note.range));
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
    return current().page.contains(target) && isOwn(event.target) ? target : null;
  }
  function hover(event) {
    hovered?.classList.remove('review-hover');
    hovered = picking && event ? elementAt(event) : null;
    hovered?.classList.add('review-hover');
  }
  const hit = event => notes.annotations.find(note => note.doc === current() && isAt(note.range,event));
  function selected() {
    const range = picking ? null : selectedIn(current().page,{clip:true});
    // Three clicks on the last line before such a view select up to its first text, with nothing of it.
    if (!range || !isOwn(range.startContainer) || range.endOffset && !isOwn(range.endContainer)) return false;
    const node = range.startContainer;
    create(node.nodeType === 1 ? node : node.parentElement,range);
    return true;
  }

  // One page can show several documents in turn, such as a tab with one of many terminals.
  function watch({page}) {
    const {annotations,show} = notes, handlers = {}, isCurrent = () => current()?.page === page;
    handlers.onpointermove = event => {
      hover(event);
      page.classList.toggle('over-note',!picking && !!hit(event));
    };
    handlers.onpointerleave = () => hover();
    // A marked field does not take the keys: they start the comment.
    handlers.onmousedown = event => {
      if (!picking || !event.target.closest('input,textarea,select')) return;
      event.preventDefault();
      page.focus({preventScroll:true});
    };
    handlers.onfocusin = event => {if (picking) hover(event)};
    handlers.onpointerup = event => {
      if (event.button !== 0 || picking) return;
      requestAnimationFrame(() => {if (isCurrent() && isShown() && !picking) selected()});
    };
    handlers.onkeyup = event => {if (isSelecting(event)) selected()};
    handlers.onkeydown = event => {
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
      if (!isOwn(event.target)) return;
      if (!getSelection().isCollapsed && page.contains(getSelection().anchorNode)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      if (event.target.closest('button,summary')) return;
      const note = hit(event) || annotations.find(entry => entry.doc === current() && !entry.range && entry.target === elementAt(event));
      if (note) show(note,true);
    },{capture:true,signal});
    Object.assign(page,handlers);
    phone.selection.follow(page,() => isCurrent() && isShown() && selected());
    signal.addEventListener('abort',() => {
      page.classList.remove('over-note');
      // A page that shows another kind of file now has the handlers of that kind.
      for (const [name,handler] of Object.entries(handlers)) if (page[name] === handler) page[name] = null;
    });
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
  const hidden = new MutationObserver(() => {if (root.hidden && picking) pick(false)});
  hidden.observe(root,{attributes:true,attributeFilter:['hidden']});
  return {pick,watch,stop() {
    listening.abort();
    hidden.disconnect();
    inspect.onclick = null;
  },isPicking:() => picking};
};
