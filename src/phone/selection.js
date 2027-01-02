// The user of a phone selects text with its own handles, and the page sees no finger there. Only the selection tells when it changed.
const REST = 300; // ms, also enough for the press on a button that takes the selection away
const pages = new WeakMap();

/** changed(): the selection rests. */
exports.watch = function watch(doc, {signal,changed}) {
  let timer;
  doc.addEventListener('selectionchange',() => {
    clearTimeout(timer);
    timer = setTimeout(() => {if (!signal.aborted) changed()},REST);
  },{signal});
};
/** selected(): makes a comment of the selected words in the page, and returns false if there are none. */
exports.follow = (page, selected) => pages.set(page,selected);
/** Makes the comment in the page of the selection. Returns false if nothing is selected in a page with comments. */
exports.select = function select({anchorNode,isCollapsed}) {
  let at = isCollapsed ? null : anchorNode;
  while (at && !pages.has(at)) at = at.parentNode;
  return !!at && pages.get(at)() !== false;
};
