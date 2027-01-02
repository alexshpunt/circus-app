// A file in the text of a draft: the file itself with the cross of the shelf.
const {closeHistory} = require('prosemirror-history');

const isBlank = node => !node.textContent.trim() && !node.content.content.some(child => !child.isText);

/** Takes out the file at `pos` in one step for Undo, with the space or the paragraph that it leaves empty. */
function removeAt(state,pos) {
  const $file = state.doc.resolve(pos),{nodeBefore,parent} = $file,end = pos + $file.nodeAfter.nodeSize;
  const next = state.doc.resolve(end).nodeAfter;
  const isSpaceSpare = next?.text?.startsWith(' ') && (!nodeBefore || nodeBefore.text?.endsWith(' '));
  const tr = closeHistory(state.tr).delete(pos,end + (isSpaceSpare ? 1 : 0));
  const $left = tr.doc.resolve(pos);
  if ($left.depth === 1 && parent.type.name === 'paragraph' && tr.doc.childCount > 1 && isBlank($left.parent)) tr.delete($left.before(),$left.after());
  return tr;
}

/** The view of the editor for one file. `content` shows it. `focus` returns to the field, which can change with the last file. */
module.exports = function createInlineFile({content,name,view,getPos,focus}) {
  const dom = document.createElement('span');
  dom.className = 'inline-file';
  const cross = require('editor/remove-cross')(name,() => {
    view.dispatch(removeAt(view.state,getPos()));
    focus();
  });
  // Backspace does the same. So Tab goes from the text to the buttons below it and does not stop here.
  cross.tabIndex = -1;
  cross.addEventListener('mousedown',event => event.preventDefault());
  // A press on a tile keeps the cursor, so the user goes on with the text after the preview.
  content.addEventListener('mousedown',event => event.target.closest('.file-tile') && event.preventDefault());
  dom.append(content,cross);
  return {dom,stopEvent:({target}) => !!target.closest?.('audio,video,a,.file-tile,.remove-image'),ignoreMutation:() => true};
};
