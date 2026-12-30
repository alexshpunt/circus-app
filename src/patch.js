// Brings new HTML into the content of a chat in place. Media, selected text, folds, focus and the scroll
// position stay alive while an agent works. A turn can have hundreds of steps and changes many times in a second,
// so a step that looks as before is not read again: its place in the new HTML is only a mark.
const fresh = new Map();
let kept;
// Pages, pictures and films of the answers that lost their place in this change. A frame starts again when it leaves the
// document, so they wait in a hidden box of it and go to their new place with moveBefore.
const EMBED = '.reply-embed',waiting = Object.assign(document.createElement('div'),{hidden:true});

/** The HTML of a step with this ID, or its mark if the page shows this HTML already. */
function stepOnce(id, html) {
  if (document.getElementById(id)?.drawnFrom === html) return `<details id="${id}" data-drawn></details>`;
  fresh.set(id,html);
  return html;
}
function patchContent(parent, html) {
  const restore = keepSelection(parent);
  const template = document.createElement('template');
  template.innerHTML = html;
  kept = new Map();
  for (const {id} of template.content.querySelectorAll('[data-drawn]')) kept.set(id,document.getElementById(id));
  patchChildren(parent,template.content);
  if (waiting.isConnected) bringBack(parent);
  for (const [id,drawnFrom] of fresh) {
    const step = document.getElementById(id);
    if (step && parent.contains(step)) step.drawnFrom = drawnFrom;
  }
  fresh.clear();
  restore?.();
}

const isMark = node => node.dataset?.drawn !== undefined;
// New content can hold steps that the page has already, such as after the start of their work changed.
function fill(node) {
  if (node.nodeType === 1) for (const mark of node.querySelectorAll('[data-drawn]')) mark.replaceWith(kept.get(mark.id));
}
/** Takes a node out of the page, and keeps the embeds in it. */
function takeOut(node) {
  if (waiting.moveBefore && node.nodeType === 1 && node.isConnected) {
    const boxes = [...node.matches(EMBED) ? [node] : [],...node.querySelectorAll(EMBED)].filter(box => box.childElementCount);
    if (boxes.length && !waiting.isConnected) document.body.append(waiting);
    for (const box of boxes) waiting.moveBefore(box,null);
  }
  if (node.parentNode !== waiting) node.remove();
}
const sameData = (a,b) => JSON.stringify(a.dataset) === JSON.stringify(b.dataset);
function bringBack(parent) {
  for (const place of parent.querySelectorAll(EMBED + ':empty')) {
    const box = [...waiting.children].find(box => sameData(box,place));
    if (!box) continue;
    place.parentNode.moveBefore(box,place);
    place.remove();
  }
  waiting.replaceChildren();
  waiting.remove();
}
function replace(old, next) {
  old.before(next);
  takeOut(old);
  fill(next);
}

function patchNode(old, next) {
  // Saved summaries are immutable. Leave lazily rendered Markdown and manual folds intact.
  // Only the button to the first kept message can come later.
  if (old.id && old.id === next.id && old.matches('.compact')) return patchChildren(old.querySelector('.compact-actions'),next.querySelector('.compact-actions'));
  // The player of several recordings, see speech/pieces.js.
  if (old.matches?.('.joined-sound') && next.matches?.('.joined-sound')) return;
  // They stand between the parts of a message and come back after the change, see speech/transcripts.js.
  if (old.matches?.('.bubble')) for (const box of old.querySelectorAll(':scope>.transcripts')) box.remove();
  // An extension filled this place.
  if (old.matches?.('.reply-block,.message-footer,.answer-entry')) {
    if (!sameData(old,next)) replace(old,next);
    return;
  }
  if (old.isEqualNode(next)) return;
  if (old.nodeName !== next.nodeName || old.id !== next.id || old.dataset?.work !== next.dataset?.work ||
      (old.nodeType === 1 && old.classList[0] !== next.classList[0])) return replace(old,next);
  if (old.nodeType === 3) {
    if (next.data.startsWith(old.data)) old.appendData(next.data.slice(old.length));
    else old.data = next.data;
    return;
  }
  if (old.nodeType !== 1) return;
  const keepFold = old.matches('details:not([class]),.tool-section,.action-row,.code-gap,.call,.thought,.compact');
  for (const {name} of [...old.attributes]) {
    if (name === 'open' && keepFold) continue;
    if (!next.hasAttribute(name)) old.removeAttribute(name);
  }
  for (const {name,value} of next.attributes) {
    if (name === 'open' && keepFold) continue;
    if (name === 'class' && old.matches('summary.clipped')) continue;
    if (old.getAttribute(name) !== value) old.setAttribute(name,value);
  }
  patchChildren(old,next);
}
function patchChildren(parent, next) {
  const nodes = Array.from(next.childNodes,node => isMark(node) ? kept.get(node.id) : node);
  const ids = new Set(nodes.map(({id}) => id).filter(Boolean)),known = new Set(kept.values());
  nodes.forEach((node,i) => {
    const old = parent.childNodes[i];
    if (old === node) return;
    if (!old) {
      parent.append(node);
      fill(node);
    // A long step ends after the steps that began later, and comes above them.
    } else if (node.id && node.id !== old.id && ids.has(old.id)) {
      old.before(node);
      fill(node);
    } else if (known.has(node)) {
      old.before(node);
      takeOut(old);
    }
    else patchNode(old,node);
  });
  while (parent.childNodes.length > nodes.length) takeOut(parent.lastChild);
}

// While nothing is selected, Chromium computes the layout for each read of the selection, whatever the property. So an
// answer that streams reads it only after a change. The event of a change comes later than the change itself, and a
// selection of the user begins with selectstart.
let isSelectionNew = true,hasSelection = false;
for (const name of ['selectstart','selectionchange']) document.addEventListener(name,() => {isSelectionNew = true},true);

// A selection ending at the edge of a paragraph must not grow with it.
// Markdown can replace text nodes as a delimiter arrives, so keep text offsets.
function keepSelection(root) {
  if (!isSelectionNew && !hasSelection) return;
  const selection = window.getSelection();
  isSelectionNew = false;
  hasSelection = !!selection?.rangeCount && !selection.isCollapsed;
  if (!hasSelection || !(root.contains(selection.anchorNode) || root.contains(selection.focusNode))) return;
  function point(node, offset) {
    if (!root.contains(node)) return () => [node,offset];
    const range = document.createRange();
    range.selectNodeContents(root);
    range.setEnd(node,offset);
    const {length} = range.toString();
    return () => {
      const walker = document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
      let left = length;
      while (walker.nextNode()) {
        if (walker.currentNode.length >= left) return [walker.currentNode,left];
        left -= walker.currentNode.length;
      }
      return [root,root.childNodes.length];
    };
  }
  const start = point(selection.anchorNode,selection.anchorOffset);
  const end = point(selection.focusNode,selection.focusOffset);
  const selected = selection.toString();
  return () => {
    if (selection.toString() !== selected) selection.setBaseAndExtent(...start(),...end());
  };
}

module.exports = {patchContent,keepSelection,stepOnce};
