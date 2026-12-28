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
  await at('#projects').getByTitle('Open Backend',{exact:true}).click();
  await at('#chat .bubble').first().waitFor();

  // An empty panel starts with the choice. The first row has the focus, and the arrows go through the rows.
  await page.keyboard.press('Control+j');
  assert.deepEqual(await tabs(),['New tab']);
  await shot('new');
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

  // Each terminal is its own. A command prints its lines one after another, and Ctrl+C ends a running one.
  await openView(app,'Terminal');
  const log = at('.terminal:visible [role=log]'),input = at('.terminal:visible input');
  await page.keyboard.type('cat pack');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  assert.match(await log.innerText(),/cat package\.json[\s\S]*"lantern-checkout"/);
  await page.keyboard.type('npm test');
  await page.keyboard.press('Enter');
  await log.getByText('pass 23').waitFor();
  await page.keyboard.type('npm start');
  await page.keyboard.press('Enter');
  await log.getByText('Listening on').waitFor();
  assert.ok(await at('.terminal:visible > .terminal-prompt > span').isHidden(),'A running command has no prompt');
  await page.keyboard.press('Control+c');
  assert.ok(await at('.terminal:visible > .terminal-prompt > span').isVisible());
  await page.keyboard.press('ArrowUp');
  assert.equal(await input.inputValue(),'npm start');
  await shot('terminal');
  await at('#addPane').click();
  await at('.view-row').filter({hasText:/^\s*Terminal\s*$/}).click();
  assert.deepEqual(await tabs(),['History','Terminal','Terminal 2']);
  assert.equal(await log.innerText(),'');

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('A new tab offers the views, every tab closes, and the terminal answers.');
})().catch(error => {console.error(error);process.exit(1)});
