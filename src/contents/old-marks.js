// Comments that the user made before 2026-12-28 have no `order`, `still` and `about` yet. Then the common code read them from
// the place itself. Without this, two frames of a film in an old draft would share one picture.
module.exports = function upgrade(mark) {
  const {anchor} = mark;
  if (!anchor || 'still' in mark || 'order' in mark || 'about' in mark) return mark;
  const order = anchor.moment ?? anchor.from,still = anchor.moment ?? anchor.view?.join();
  if (order !== undefined) mark.order = order;
  if (still !== undefined) mark.still = String(still);
  if (anchor.element && anchor.css) mark.about = 'Element: `' + anchor.css.join(' >>> ') + '`';
  return mark;
};
