const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');

const prototype = pathToFileURL(path.resolve('prototype.html')).href;

async function open(page, title) {
  await page.goto(prototype + '#projects');
  await page.reload();
  const app = appOf(page);
  await app.locator('#projects').getByTitle(new RegExp('^Open ' + title + '( · |$)')).click();
  await app.locator('#paneTitle:enabled').filter({hasText: title}).waitFor();
  return app;
}

async function checkModels(page) {
  const app = await open(page, 'Product name');
  const chip = app.locator('#modelChip');
  const menu = app.locator('.pop.models.show');
  const rows = menu.locator('.pop-list .pop-row');
  const search = menu.locator('.pop-filter');
  const before = await chip.innerText();

  await chip.click();
  assert.equal(await rows.count(), 4);
  assert.equal(await rows.first().getAttribute('aria-selected'), 'true');
  assert.match(await rows.first().innerText(), new RegExp(before.replaceAll('.', '\\.')));

  // The search covers providers and models, and the menu keeps its size.
  const size = await menu.boundingBox();
  await search.fill('openr opus');
  assert.equal(await rows.count(), 1);
  assert.match(await rows.innerText(), /anthropic\/claude-opus-5-5\s+OpenRouter/);
  assert.deepEqual(await menu.boundingBox(), size);
  await search.fill('no such model');
  await menu.getByText('No model matches').waitFor();

  // Arrow keys: the provider, then the model.
  await search.fill('');
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowDown']) await page.keyboard.press(key);
  assert.equal(await menu.locator('.tabs .chosen').innerText(), 'GitHub Copilot');
  await page.keyboard.press('Enter');
  await menu.waitFor({state: 'hidden'});
  assert.equal(await chip.innerText(), 'claude-sonnet-5-5');
  await chip.click();
  assert.match(await rows.first().innerText(), /claude-sonnet-5-5\s+GitHub Copilot/);
  assert.match(await rows.nth(1).innerText(), new RegExp(before.replaceAll('.', '\\.')));

  // A model that is too small for the chat asks first.
  await search.fill('qwen4-30b');
  await page.keyboard.press('Enter');
  await menu.getByText('and the model takes 8k').waitFor();
  await page.keyboard.press('Escape');
  await menu.getByText('Too small for this chat').waitFor();
  await page.keyboard.press('Enter');
  await menu.getByRole('button', {name: 'Compact and switch'}).click();
  assert.equal(await chip.innerText(), 'claude-sonnet-5-5');
  await chip.filter({hasText: 'qwen4-30b'}).waitFor({timeout: 9000});

  // One provider: a plain list.
  const codex = await open(page, 'Tax return');
  await codex.locator('#modelChip').click();
  assert.equal(await codex.locator('.pop.models .tabs').count(), 0);
  assert.equal(await codex.locator('.pop.models .pop-row').count(), 9);
  await page.keyboard.press('Escape');
}

async function checkLevels(page) {
  const app = await open(page, 'Product name');
  const chip = app.locator('#levelChip');
  const menu = app.locator('.pop.levels.show');
  const track = menu.getByRole('slider');
  await chip.click();
  await track.press('Home');
  assert.equal(await chip.innerText(), 'low');
  await track.press('ArrowRight');
  assert.equal(await chip.innerText(), 'medium');
  await menu.getByText('default', {exact: true}).waitFor();

  // The pointer names a level before the press, and a drag sets it on release.
  const {x, y, width, height} = await track.boundingBox();
  await page.mouse.move(x + width - 8, y + height / 2);
  await menu.getByText('max', {exact: true}).waitFor();
  assert.equal(await chip.innerText(), 'medium');
  await page.mouse.down();
  await page.mouse.move(x + 8, y + height / 2, {steps: 4});
  await page.mouse.up();
  assert.equal(await chip.innerText(), 'low');
  await page.keyboard.press('Escape');
  await menu.waitFor({state: 'hidden'});
  assert.ok(await chip.evaluate(el => el === document.activeElement));
}

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({viewport: {width: 1280, height: 800}});
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await checkModels(page);
    await checkLevels(page);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
