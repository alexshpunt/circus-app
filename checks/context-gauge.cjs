// The line below the composer, the context segment of its plate and the Context panel.
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const prototype = pathToFileURL('prototype.html').href;

async function checkGauge(page) {
  const app = page.frameLocator('iframe:visible');
  const input = app.locator('#input');
  const chip = app.locator('#contextChip');
  const control = app.locator('#compactNow');
  const detail = app.locator('#contextReading');
  const progress = app.locator('.compact-run');
  const summaries = app.locator('details.compact');
  const metrics = app.locator('#metrics');
  await page.goto(prototype + '#history');
  await input.fill('Keep this draft');
  const initial = await summaries.count();
  // The left side only tells where the agent works. It has no speed without a running reply.
  assert.equal((await app.locator('#sessionInfo').innerText()).replace(/\s+/g, ' '), 'WSL · ~/dev/circus · main');
  assert.equal(await app.locator('#sessionInfo button').count(), 0);
  assert.equal(await metrics.isVisible(), false);

  const visible = locator => locator.evaluate(el => el.checkVisibility({opacityProperty: true}));
  assert.equal(await visible(control), false);
  const position = await chip.boundingBox();
  await chip.hover();
  assert.equal(await visible(control), true);
  const reading = await detail.innerText();
  assert.match(reading, /^\d+\.\d% of 272k$/);
  assert.equal(await chip.innerText(), Math.round(parseFloat(reading)) + '%');
  assert.deepEqual(await chip.boundingBox(), position);
  const target = await control.boundingBox();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 12 });
  await page.mouse.click(target.x + target.width / 2, target.y + target.height / 2);
  await progress.waitFor();
  await chip.hover();
  assert.ok(await visible(detail));
  assert.equal(await control.isVisible(), false);
  await page.keyboard.press('Escape');
  await progress.waitFor({ state: 'hidden' });
  assert.equal(await input.inputValue(), 'Keep this draft');

  assert.equal(await visible(control), false);
  await input.hover();
  await app.locator('#send').focus();
  await page.keyboard.press('Tab');
  assert.ok(await chip.evaluate(el => el.matches(':focus-visible')));
  await page.keyboard.press('Tab');
  assert.ok(await control.evaluate(el => el.matches(':focus-visible')));
  assert.equal(await visible(control), true);
  await page.keyboard.press('Enter');
  await progress.waitFor();
  await page.keyboard.press('F9');
  await progress.waitFor({ state: 'hidden' });
  assert.equal(await summaries.count(), initial + 1);
  assert.equal(await input.inputValue(), 'Keep this draft');

  await page.setViewportSize({width: 320, height: 800});
  await chip.hover();
  assert.equal(await visible(control), true);
  const popup = await app.locator('.context-details').boundingBox();
  assert.ok(popup.x >= 0 && popup.x + popup.width <= 320);
  const level = await app.locator('#levelChip').boundingBox();
  assert.ok(level.x + level.width <= 320);
  // Without room the start of the path goes, because the end tells where the agent works.
  await app.locator('#location').evaluate(line => {line.style.maxWidth = '160px';});
  const [path, name] = await app.locator('#sessionInfo :is(.path,.branch)').evaluateAll(parts => parts.map(part => {
    const [box, text] = [part, part.querySelector('bdi')].map(el => el.getBoundingClientRect());
    return {before: box.left - text.left, after: text.right - box.right};
  }));
  assert.ok(path.before > 0 && path.after < 1, JSON.stringify(path));
  assert.ok(name.after < 1, 'the branch stays whole: ' + JSON.stringify(name));
  if (process.env.SHOT) await page.screenshot({path: process.env.SHOT});
  await app.locator('#location').evaluate(line => {line.style.maxWidth = '';});
  await page.keyboard.press('Escape');
  assert.equal(await visible(control), false);

  // The speed shows only during a reply.
  await page.setViewportSize({width: 1000, height: 800});
  await input.press('Enter');
  await page.keyboard.press('F8');
  await metrics.getByText('27 t/s', {exact: true}).waitFor({timeout: 20000});
  await page.keyboard.press('F8');
  await metrics.hover();
  await app.locator('#speedTip').waitFor();
  assert.match(await app.locator('#ttaValue').textContent(), /\d/);
  await page.keyboard.press('Escape');
  await app.locator('#speedTip').waitFor({state: 'hidden'});
  await page.keyboard.press('F8');
  await metrics.waitFor({state: 'hidden', timeout: 20000});
}

async function checkPanel(page) {
  const app = appOf(page);
  const chip = app.locator('#contextChip');
  const panel = app.locator('#docContext');
  const part = name => panel.locator('[data-key=' + name + ']>summary');
  const open = async title => {
    await app.locator('#projects').getByTitle(new RegExp('^Open ' + title + '( · |$)')).click();
    await app.locator('#paneTitle:enabled').filter({hasText: title}).waitFor();
    await chip.click();
    await panel.waitFor();
  };
  await page.setViewportSize({width: 1280, height: 800});
  await page.goto(prototype + '#projects');
  await page.reload();

  // Pi: parts from the largest to the smallest, down to the text.
  await open('Product name');
  assert.equal(await chip.getAttribute('aria-expanded'), 'true');
  const tokens = await panel.locator('.context-part:not(.context-free)').evaluateAll(rows => rows.map(row => {
    const text = row.querySelector('.context-size').textContent;
    return parseFloat(text) * (text.endsWith('k') ? 1000 : 1);
  }));
  assert.ok(tokens.length >= 5);
  assert.deepEqual(tokens, tokens.toSorted((a, b) => b - a));
  await part('prompt').click();
  await part('prompt-0').click();
  assert.match(await panel.locator('[data-key=prompt-0] pre').innerText(), /^You are a coding assistant/);
  await part('talk').click();
  assert.match(await panel.locator('[data-key=talk] .context-items').innerText(), /You\s+Give me three names/);

  // Compact keeps the open parts and gives way to the progress.
  await panel.getByRole('button', {name: 'Compact'}).click();
  await panel.getByText('Compacting…').waitFor();
  assert.ok(await panel.locator('[data-key=prompt-0] pre').isVisible());
  await page.keyboard.press('Escape');
  await panel.getByRole('button', {name: 'Compact'}).waitFor();

  await chip.click();
  await panel.waitFor({state: 'hidden'});
  assert.ok(await chip.evaluate(el => el === document.activeElement));

  // Other agents tell less. The panel shows that much and invents nothing.
  await open('Backend');
  await part('prompt').click();
  assert.equal(await panel.locator('[data-key=prompt] details').count(), 0);
  await open('Tax return');
  assert.equal(await panel.locator('.context-part').count(), 0);
  assert.match(await panel.innerText(), /of 272k tokens[^]*Codex reports only the total/);
}

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await checkGauge(page);
    await checkPanel(page);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
