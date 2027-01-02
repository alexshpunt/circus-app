// The least width of a side panel: its header shows all its buttons and a whole tab with its cross. The window buttons and the
// button of an update lie over the header, and its padding keeps their place. So the least width changes with them.
const {leastWidth} = require('tabs/look');

/**
 * row: the tabs. add: the button behind them. tools: the first button of the group at the end. changed: the header has another
 * room now. Returns a function that gives the width in the pixels of the panel. The header must be on the screen.
 */
module.exports = function createHeaderRoom({header,row,add,tools,zoom,changed}) {
  // The content box also changes with the padding.
  new ResizeObserver(changed).observe(header);
  return () => {
    const box = element => element.getBoundingClientRect(),css = getComputedStyle(header),scale = header.currentCSSZoom;
    const before = box(row).left-box(header).left,plus = box(add).right-box(row).right,end = box(header.lastElementChild).right-box(tools).left;
    const buttons = (before+plus+end)/scale+parseFloat(css.columnGap)+parseFloat(css.paddingRight);
    return Math.ceil((buttons+leastWidth(row))*scale/zoom());
  };
};
