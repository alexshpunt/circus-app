// The menu of the right button for everything in one area, such as the rows of a list. The area only says what is
// under the pointer and what one can do with it. Mouse, keys, place and focus are the same everywhere.
const createRowMenu = require('row-menu');
const atPointer = require('at-pointer');

/**
 * area: the element that listens. root: the place of the menu in the page. page: the window of the area.
 * at(event) answers the element with the menu, or nothing. items(element) answers the rows as row-menu takes them.
 */
module.exports = function createContextMenu({area,root,name,page = window,at,items}) {
  const menu = createRowMenu({root,name});

  // Answers whether the menu opened. Without a row to press there is nothing to open.
  function open(element,place) {
    const rows = items(element);
    if (!rows?.some(row => row.name && !row.off)) return false;
    menu.open(rows,box => atPointer(box,{...place,page}));
    return true;
  }
  area.addEventListener('contextmenu',event => {
    const element = at(event);
    if (!element) return;
    event.preventDefault();
    open(element,{x:event.clientX,y:event.clientY});
  });
  area.addEventListener('keydown',event => {
    if (event.key !== 'ContextMenu' && !(event.key === 'F10' && event.shiftKey)) return;
    const element = at(event);
    if (!element) return;
    // The keys have no pointer, so the menu opens below the element.
    const {left,bottom} = element.getBoundingClientRect();
    event.preventDefault();
    event.stopPropagation();
    open(element,{x:left,y:bottom});
  });
  return {open,close:menu.close};
};
