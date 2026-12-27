// The menu of the name in the sidebar: what belongs to the whole app and not to one chat.
const createRowMenu = require('row-menu');

/** root: the window with the button and the menu. items: the rows of row-menu. */
module.exports = function createBrandMenu({root,items}) {
  const menu = createRowMenu({root,name:'brand-menu'});
  root.addEventListener('click',event => {
    const button = event.composedPath().find(node => node.matches?.('.circus-brand'));
    if (!button) return;
    if (menu.isOpen()) return menu.close();
    menu.open(items,element => {
      const {left,bottom} = button.getBoundingClientRect();
      Object.assign(element.style,{left:left + 'px',top:bottom + 'px'});
    },button);
  });
};
