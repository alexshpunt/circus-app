// Opens a view of the side panel: by its tab, or by its row in a new tab.
exports.openView = async function openView(app, name) {
  const tab = app.locator('#paneTabs').getByRole('tab',{name,exact:true}),row = app.locator(`#docNew .view-row:has(> span:text-is("${name}"))`);
  // The classic window has no panel, only History next to the chat.
  if (!await app.locator('#paneTabs').count()) return app.locator('#actToggle').click();
  if (!await app.locator('#panelHeader').isVisible()) await app.locator('#actToggle').click();
  if (await tab.count()) return tab.click();
  if (!await row.isVisible()) await app.locator('#addPane').click();
  await row.click();
};
// Chooses a file in the tree of Files, which can stand next to the page or float over it.
exports.openFile = async function openFile(app, name) {
  const tree = app.locator('#docFiles .file-tree');
  if (!await tree.isVisible()) await app.locator('#docFiles .files-toggle').click();
  await tree.locator('.tree-row').getByText(name,{exact:true}).click();
};
