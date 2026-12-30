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
// Without a graphics card the processor draws the first picture of a 3D file. That stops the page for some seconds, on two
// busy processors for more than the usual limit of a check. All later pictures take less than half a second.
const MODEL_MS = 60000;
exports.modelDrawn = async function modelDrawn(app) {
  await app.locator('.model-page[data-ready]:visible').waitFor({timeout:MODEL_MS});
  await app.locator('.model-page:visible canvas').evaluate(async canvas => {
    for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
    canvas.getContext('webgl2').finish();
    await new Promise(requestAnimationFrame);
  },undefined,{timeout:MODEL_MS});
};
// Chooses a file in the tree of Files, which can stand next to the page or float over it.
exports.openFile = async function openFile(app, name) {
  const tree = app.locator('#docFiles .file-tree');
  await drawn(app);
  if (!await tree.isVisible()) await app.locator('#docFiles .files-toggle').click();
  const isModel = name.endsWith('.glb');
  // The first picture of a 3D file can begin before the click ends, and then the click waits for it too.
  // A file of an answer stands in Artifacts too, above its row in the project.
  await tree.locator('.tree-row').getByText(name,{exact:true}).last().click(isModel ? {timeout:MODEL_MS} : {});
  if (isModel) await exports.modelDrawn(app);
};
