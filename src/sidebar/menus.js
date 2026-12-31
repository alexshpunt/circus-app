// The menus of the right button in the tree. A new kind of row gets its menu with one line here.
const createContextMenu = require('context-menu');
const rowMenus = {group:projectMenu,topic:item => isClown(item) && !item.parked ? clownMenu(item,chatMenu(item)) : builtInOf(item) ? withoutDelete(chatMenu(item)) : chatMenu(item)};
const menuRow = ({target}) => {
  // The field for a new name keeps the menu and the keys of a text field.
  const row = target.closest?.('#tree .row:not(:has(.renaming))');
  return row && !drag?.active && !drag?.keyboard && !dialog.open && rowMenus[rowItem(row).type] ? row : null;
};
function attachMenus() {
  createContextMenu({
    area:nav,root:workspace.body,name:'sidebar-menu',page:shell.page,at:menuRow,
    items(row) {
      // The focus goes back to the row when the menu closes.
      row.querySelector('.primary').focus({preventScroll:true});
      return rowMenus[rowItem(row).type](rowItem(row));
    }
  });
}
nav.addEventListener('keydown',event => {
  if (event.key !== 'F2' || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
  const row = menuRow(event);
  const rename = row && rowMenus[rowItem(row).type](rowItem(row))?.find(({key,off}) => key === 'F2' && !off);
  if (!rename) return;
  event.preventDefault();
  event.stopPropagation();
  rename.run();
});
