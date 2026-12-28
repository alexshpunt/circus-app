// The row of a project by its name. Its title is the path of its folder or the name.
const projectRow = (tree,name) => tree.locator('.row.group .primary')
  .filter({has:tree.page().locator('.name').getByText(name,{exact:true})});

module.exports = {projectRow};
