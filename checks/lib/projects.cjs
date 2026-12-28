// The row of a project by its name. Its title is the path of its folder or the name.
const projectRow = (tree,name) => tree.locator('.row.group .primary')
  .filter({has:tree.page().locator('.name').getByText(name,{exact:true})});

/** Picks from the menu of the right button on a chat or a project in the sidebar. */
async function chooseIn(row, name) {
  await row.click({button:'right'});
  await row.page().locator('.shell .sidebar-menu.show').getByRole('menuitem',{name,exact:true}).click();
}

module.exports = {projectRow,chooseIn};
