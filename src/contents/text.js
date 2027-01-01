// The one search for selected text. The chat, documents, lines of code and web pages count and find their words with it.
// It also runs inside a web page (live-page/source.js), so it needs nothing else.

const inside = (rect,{clientX,clientY}) => clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;

/** The number of characters in `root` before this place. */
function offsetOf(root,node,offset) {
  const before = new Range();
  before.selectNodeContents(root);
  before.setEnd(node,offset);
  return before.toString().length;
}

/** The characters `from` to `to` of the text in `root`, or null if the text is shorter. */
function rangeIn(root,from,to) {
  const texts = document.createTreeWalker(root,NodeFilter.SHOW_TEXT),range = new Range();
  let at = 0,started = false;
  for (let node; node = texts.nextNode(); at += node.length) {
    if (!started && from < at + node.length) {
      range.setStart(node,from - at);
      started = true;
    }
    if (started && to <= at + node.length) {
      range.setEnd(node,to - at);
      return range;
    }
  }
  return null;
}

/**
 * The words that the user selected in `root`. Three clicks on the last line select up to the start of the next text, with
 * nothing of it, so the words then end with `root`. A selection that takes more is not in `root`, or `clip` cuts it.
 */
function selectedIn(root,{clip = false} = {}) {
  const selection = getSelection();
  if (!selection.rangeCount || selection.isCollapsed || !selection.toString().trim()) return null;
  const range = selection.getRangeAt(0).cloneRange();
  if (!root.contains(range.startContainer)) return null;
  if (root.contains(range.endContainer)) return range;
  if (range.endOffset && !clip) return null;
  range.setEnd(root,root.childNodes.length);
  return range;
}

/** Tells if the pointer is on these words. */
const isAt = (range,event) => !!range && [...range.getClientRects()].some(rect => inside(rect,event));

/** Runs after Shift and an arrow key changed the selection. */
const isSelecting = event => event.shiftKey && event.key.startsWith('Arrow');

const words = new Intl.Segmenter(undefined,{granularity:'word'});

function wordAt(chat,event) {
  const range = document.caretRangeFromPoint(event.clientX,event.clientY);
  const node = range?.startContainer;
  if (node?.nodeType !== Node.TEXT_NODE || !chat.contains(node)) return null;
  // The caret can fall on either side of the letter, or at the end of a line in empty space.
  const parts = words.segment(node.data),at = range.startOffset;
  for (const offset of [at,at - 1]) {
    const part = parts.containing(offset);
    if (!part?.isWordLike) continue;
    range.setStart(node,part.index);
    range.setEnd(node,part.index + part.segment.length);
    if (isAt(range,event)) return range;
  }
  return null;
}

module.exports = {wordAt,offsetOf,rangeIn,selectedIn,isAt,isSelecting};
