// A row that a press unfolds in place. Its arrow tells if it is open.
const {chevron} = require('chevron');

/** The arrow stands directly after the name in the row. */
exports.arrow = `<span class="row-arrow">${chevron()}</span>`;
/**
 * line: the row with its buttons, or the row. key: of its fold. isOpen: at first. what: what it shows, for its tooltip.
 * fill(): the elements inside, at the first look.
 */
exports.foldRow = (folds, line, {key,isOpen = false,what,fill}) => {
  const box = document.createElement('div'),inside = document.createElement('div'),row = line.matches('button') ? line : line.firstChild,words = row.title;
  box.className = 'row-fold';
  inside.className = 'row-inside';
  const draw = isShown => {
    row.setAttribute('aria-expanded',isShown);
    row.querySelector('.row-arrow').firstChild.classList.toggle('right',!isShown);
    row.title = [words,(isShown ? 'Hide ' : 'Show ') + what].filter(Boolean).join('\n');
    inside.hidden = !isShown;
    if (isShown && !inside.children.length) inside.append(...fill());
  };
  const turn = () => {
    const next = inside.hidden;
    folds.set(key,next);
    draw(next);
  };
  row.onclick = turn;
  // As in a tree: right opens, and left closes.
  row.addEventListener('keydown',event => {
    if (event.key !== (inside.hidden ? 'ArrowRight' : 'ArrowLeft')) return;
    event.preventDefault();
    turn();
  });
  box.append(line,inside);
  draw(folds.get(key) ?? isOpen);
  return box;
};
