// The panel decides about its parts after it has its size, so the checks look at them after the next pictures.
const drawn = app => app.locator('body').evaluate(async () => {for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame)});
// Opens a view of the side panel: by its tab, or by its row in a new tab.
exports.openView = async function openView(app, name) {
  const tab = app.locator('#paneTabs').getByRole('tab',{name,exact:true}),row = app.locator(`#docNew .view-row:has(> span:text-is("${name}"))`);
  await drawn(app);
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
  await drawn(app);
  if (!await tree.isVisible()) await app.locator('#docFiles .files-toggle').click();
  await tree.locator('.tree-row').getByText(name,{exact:true}).click();
};
