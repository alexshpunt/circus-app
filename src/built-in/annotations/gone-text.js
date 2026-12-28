// The words of a comment that are no longer in the document, at its top while the comment is open.
module.exports = function createGoneText(stage) {
  const box = document.createElement('p');
  box.className = 'gone-text';
  box.hidden = true;
  stage.append(box);
  return {
    show(note) {
      box.textContent = note.quote;
      box.hidden = !note.lost;
      if (note.lost) note.target = box;
    },
    /** active: the open comment. */
    refresh(active) {box.hidden = !active?.lost},
    remove:() => box.remove()
  };
};
