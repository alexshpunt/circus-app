// The place of a menu below its button. Without room there, it stands above it.
const GAP = 4,EDGE = 8;

module.exports = function belowButton(element, page) {
  return menu => {
    const scale = menu.currentCSSZoom || 1,at = element.getBoundingClientRect(),{width,height} = menu.getBoundingClientRect();
    const below = at.bottom + GAP + height <= page.innerHeight - EDGE || at.top < height + GAP + EDGE;
    menu.style.left = Math.max(EDGE,Math.min(at.left,page.innerWidth - width - EDGE)) / scale + 'px';
    menu.style.top = (below ? at.bottom + GAP : Math.max(EDGE,at.top - GAP - height)) / scale + 'px';
  };
};
