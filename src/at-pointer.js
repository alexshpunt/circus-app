// The place of every menu of the right button: its left top corner is at the pointer. Without room below, the menu
// opens up from the pointer. At the right edge of the window it moves left only as much as it must.
const EDGE = 6;

// page: the window of the menu. The window around the chats is not the page of this script.
module.exports = function atPointer(menu,{x,y,page = window}) {
  const {innerWidth,innerHeight} = page;
  const scale = Number(page.getComputedStyle(page.document.body).zoom) || 1;
  const {width,height} = menu.getBoundingClientRect();
  const below = y + height <= innerHeight - EDGE, above = y - height >= EDGE;
  const left = Math.max(EDGE,Math.min(x,innerWidth - width - EDGE));
  const top = below ? y : above ? y - height : Math.max(EDGE,innerHeight - height - EDGE);
  Object.assign(menu.style,{left:left / scale + 'px',top:top / scale + 'px',bottom:'auto'});
};
