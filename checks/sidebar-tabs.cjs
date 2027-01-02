// A tab of the tree without an agent: a project or the top starts one, its page is only the side panel, the row takes the name
// of its first view, both stay after a restart, and the row closes.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf,putGuideAway} = require('./lib/app.cjs');
const {openNative,reloadNative} = require('./lib/native.cjs');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1300,height:850}}),errors = [];
  page.on('pageerror',error => errors.push(error.message));
  page.setDefaultTimeout(6000);
  await openNative(page);
  const app = appOf(page),at = selector => app.locator(selector),tree = at('#projects');
  const shot = async name => {if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/sidebar-tabs-${name}.png`})};
  const project = tree.locator('.row.group').filter({hasText:'Marketing'});
  const tab = name => tree.locator('.row.topic').filter({hasText:name});
  const views = () => at('#docNew .view-row span:not(.ico)').allInnerTexts();
  await putGuideAway(app);

  await project.hover();
  await project.locator('[data-action=tab]').click();
  await tab('New tab').waitFor();
  // The page has no chat, and no view of an agent.
  assert.ok(await at('#input').isHidden());
  const offered = await views();
  assert.ok(offered.includes('Tasks') && !offered.includes('History') && !offered.includes('Changes'),offered.join());
  await at('#docNew .view-row').filter({hasText:'Tasks'}).click();
  await tab('Tasks').waitFor();
  assert.deepEqual(await at('.tasks-bar [role=radio]').allInnerTexts(),['Milestones','All tasks','Graph','Statistics']);
  await at('.tasks-bar [data-key=view-graph]').click();
  // It stands as far from the sidebar as the tab of a chat, see below.
  const viewTab = await at('.pane-tab.current').boundingBox().then(box => box.x);
  // A tab alone in the window has no name above its tabs.
  assert.equal(await page.locator('.chat-tab:visible').count(),0);
  await shot('graph');

  // Another chat and back, then a restart.
  await tree.getByTitle(/^Open Website( · |$)/).click();
  await at('#input').waitFor();
  await tab('Tasks').locator('.primary').click();
  await at('.tasks-bar [data-key=view-graph][aria-checked=true]').waitFor();
  // The view takes the keys, so no ring stands around the name of its tab.
  await at('#documents>:focus').waitFor();
  // The samples live in the chat that reads them first, so a chat that stays is on the screen at the restart.
  await tree.getByTitle(/^Open Website( · |$)/).click();
  await reloadNative(page);
  await tab('Tasks').locator('.primary').click();
  await at('.tasks-bar [data-key=view-graph][aria-checked=true]').waitFor();
  assert.ok(await at('#input').isHidden());

  // The panel stays with its last tab closed, and that empty tab takes the next press on New tab.
  await at('.pane-tab .dismiss').click();
  await tab('New tab').waitFor();
  assert.ok((await views()).includes('Tasks'));
  await project.hover();
  await project.locator('[data-action=tab]').click();
  assert.equal(await tab('New tab').count(),1);
  await tab('New tab').hover();
  await tab('New tab').locator('[data-action=park]').click();
  await tab('New tab').waitFor({state:'detached'});

  // The same at the top of the tree. An empty tab goes when the user leaves it, as an empty chat.
  await at('.sidebar-head [data-action=tab]').click();
  await tab('New tab').waitFor();
  await tree.getByTitle(/^Open Website( · |$)/).click();
  await tab('New tab').waitFor({state:'detached'});
  // The name of the chat is its tab, with the same room on both sides. A press on it does nothing more, and its menu is
  // that of the row in the tree. A card of the menu opens below the tab, also without the sidebar.
  const current = page.locator('.chat-tab.current [role=tab]');
  assert.ok(Math.abs((await page.locator('.chat-tab.current').boundingBox()).x - viewTab) < 1,`view tab at ${viewTab}`);
  const [before,after] = await current.evaluate(el => {
    const box = el.parentElement.getBoundingClientRect(),[icon,name] = ['.harness','bdi'].map(part => el.querySelector(part).getBoundingClientRect());
    return [icon.left-box.left,box.right-name.right];
  });
  assert.equal(before,after);
  await current.click();
  assert.ok(await at('#chatLook').isHidden());
  await current.click({button:'right'});
  await page.locator('.tab-menu').getByRole('menuitem',{name:/Change Color/}).click();
  await page.locator('.tab-cards').getByRole('dialog').waitFor();
  await shot('card');
  await page.keyboard.press('Escape');
  await page.locator('.tab-cards').getByRole('dialog').waitFor({state:'detached'});
  await page.keyboard.press('Control+Alt+B');
  await current.click({button:'right'});
  await page.locator('.tab-menu').getByRole('menuitem',{name:/Delete/}).click();
  await page.locator('.tab-cards').getByRole('dialog').waitFor();
  await shot('question');

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('A tab without an agent opens views of a project, comes back after a restart and closes.');
})().catch(error => {console.error(error);process.exit(1)});
