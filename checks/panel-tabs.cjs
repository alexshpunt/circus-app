// The tabs of the side panel: a new tab offers the views, every tab closes, and the terminal answers.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative} = require('./lib/native.cjs');
const {openView} = require('./lib/panel.cjs');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1600,height:900}}),errors = [];
  page.on('pageerror',error => errors.push(error.message));
  await openNative(page);
  const app = appOf(page),at = selector => app.locator(selector);
  const tabs = () => at('#paneTabs [role=tab]').allInnerTexts(),shown = () => at('#paneTabs [aria-selected=true]').innerText();
  const shot = async name => {if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/tabs-${name}.png`})};
  await at('#projects').getByTitle(/^Open Backend( · |$)/).click();
  await at('#chat .bubble').first().waitFor();

  // An empty panel starts with the choice. The first row has the focus, and the arrows go through the rows.
  await page.keyboard.press('Control+j');
  assert.deepEqual(await tabs(),['New tab']);
  await shot('new');
  // Tasks and Files stand before it.
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  assert.deepEqual(await tabs(),['Changes'],'The view takes the place of the new tab');
  await openView(app,'Files');
  await openView(app,'History');
  assert.ok(await at('#activity').isVisible());
  // A second press on + does not make a second page, and an open view comes back to the front.
  await at('#addPane').click();
  await at('#addPane').click();
  await at('.view-row').filter({hasText:'Changes'}).click();
  assert.deepEqual([await tabs(),await shown()],[['Changes','Files','History'],'Changes']);

  // A closed tab gives way to the one before it. The panel comes back as it was, and goes with its last tab.
  await at('#tab-docChanges').press('Delete');
  assert.deepEqual([await tabs(),await shown()],[['Files','History'],'History']);
  await page.keyboard.press('Control+j');
  await page.keyboard.press('Control+j');
  assert.equal(await shown(),'History');
  await at('#tab-history').press('Delete');
  assert.ok(await at('#activity').isHidden());
  await at('.pane-tab .dismiss').click();
  assert.ok(await at('#panelHeader').isHidden());
  // An arrow in the chat opens History by itself.
  await at('#chat .acts button[title="Show in history"]').last().click();
  assert.equal(await shown(),'History');

  // A terminal of the agent has a row in a new tab. The row Terminal starts one more, and each has a tab of its own.
  await openView(app,'shell');
  const line = text => at('.term-pane:visible .term-row').filter({hasText:text}).first();
  await page.keyboard.type('ls');
  await page.keyboard.press('Enter');
  await line('package.json').waitFor();
  await shot('terminal');
  await at('#addPane').click();
  await at('#docNew .view-row').filter({hasText:/^\s*Terminal\s*$/}).click();
  await line('shop').waitFor();
  assert.equal(await line('package.json').count(),0);
  assert.deepEqual(await tabs(),['History','shell','Terminal']);
  await at('#addPane').click();
  assert.equal(await at('#docNew .view-row').filter({hasText:/^\s*Terminal\s*$/}).count(),1);
  assert.equal(await at('#docNew .view-row').filter({hasText:'shell'}).count(),0,'It has a tab already');

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('A new tab offers the views, every tab closes, and the terminal answers.');
})().catch(error => {console.error(error);process.exit(1)});
