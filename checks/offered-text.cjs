// An extension writes a text for the message field: into an empty field, or into a row above it next to what the user wrote.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {reloadNative} = require('./lib/native.cjs');
const uneven = require('./lib/gaps.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');

const SHOP = '/home/ada/shop',shots = process.env.SHOTS;
const TEXT = 'Continue with the plan in docs/plan.md, from step 4',OWN = 'Please also look at the narrow window';

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1280,height:850},reducedMotion:'reduce'}),errors = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror',error => errors.push(error.stack));
  const app = appOf(page),row = app.getByRole('group',{name:'Text from an extension'}),input = app.locator('#input'),rich = app.locator('#rich .ProseMirror');
  const give = text => page.evaluate(text => window.ask('shop',{method:'_app.circus/draft',params:{sessionId:'shop',text}}),text);
  const value = () => input.inputValue();
  const hasFocus = () => input.evaluate(field => field.ownerDocument.activeElement === field || !!field.ownerDocument.activeElement.closest('#rich'));
  async function until(check, message) {
    for (const end = Date.now() + 15000; Date.now() < end; await page.waitForTimeout(30)) if (await check()) return;
    assert.fail(message);
  }
  const becomes = expected => until(async () => await value() === expected,`the field gets: ${expected}`);
  // A text of several lines has another field, and it stays there when the window gets wider.
  const pressField = async () => (await rich.isVisible() ? rich : input).click();
  async function clear() {
    await pressField();
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Delete');
    await becomes('');
  }
  async function looks(name) {
    if (!shots) return;
    await page.screenshot({path:`${shots}/offered-${name}.png`});
    const paint = theme => Promise.all([page,app].map(place => place.locator('html').first().evaluate((root,theme) => {root.dataset.theme = theme},theme)));
    await paint('ink');
    await page.screenshot({path:`${shots}/offered-${name}-dark.png`});
    await paint('paper');
    await page.setViewportSize({width:480,height:850});
    await page.screenshot({path:`${shots}/offered-${name}-narrow.png`});
    await page.setViewportSize({width:1280,height:850});
  }
  await openWithDisks(page,{disks:{'':createDisk(SHOP,{'readme.md':'# Shop'})},reply:'The plan is ready.'});
  await openChat(page,{title:'Shop',session:'shop',folder:SHOP});
  await app.locator('#chat .reply').first().waitFor();

  await give(TEXT);
  await becomes(TEXT);
  assert.equal(await row.isVisible(),false);
  await pressField();
  await page.keyboard.press('Control+Z');
  await becomes('');
  await give('First line\nSecond line');
  await rich.getByText('Second line').waitFor();
  await pressField();
  await page.keyboard.press('Control+Z');
  await becomes('');
  await give(TEXT);
  await becomes(TEXT);
  await looks('empty');

  // Over the text of the user it only stands above the field.
  await clear();
  await page.keyboard.type(OWN);
  await give(TEXT);
  await row.waitFor();
  assert.equal(await value(),OWN);
  assert.deepEqual((await app.locator('body').evaluate(uneven)).problems,[]);
  await looks('own');
  const add = row.getByRole('button',{name:'Add to my text'});
  await add.focus();
  await page.keyboard.press('Enter');
  await row.waitFor({state:'hidden'});
  await becomes(`${OWN}\n\n${TEXT}`);
  assert.ok(await hasFocus(),'the user writes on');
  await page.keyboard.press('Control+Z');
  await becomes(OWN);

  // In a text of several lines it goes to the end, and a selection stays.
  await clear();
  await page.keyboard.type('One');
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.type('Two');
  await rich.waitFor();
  await give(TEXT);
  await row.waitFor();
  await rich.click();
  await page.keyboard.press('Control+A');
  await add.click();
  await until(async () => /^One\s+Two\s+Continue with the plan/.test(await value()),'nothing of the text is lost');

  // A dismissed text and one that the field got do not come back, and one that waits does.
  await clear();
  await page.keyboard.type(OWN);
  await give('Wait for me');
  await row.waitFor();
  await page.waitForTimeout(500);
  await reloadNative(page);
  await row.getByText('Wait for me').waitFor();
  await becomes(OWN);
  await row.getByRole('button',{name:'Dismiss this text'}).click();
  await row.waitFor({state:'hidden'});
  assert.ok(await hasFocus());
  await page.waitForTimeout(500);
  await reloadNative(page);
  await app.locator('#chat .reply').first().waitFor();
  await becomes(OWN);
  await page.waitForTimeout(500);
  assert.equal(await row.isVisible(),false);
  assert.equal(await value(),OWN);
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('A text of an extension never takes the place of what the user wrote.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
