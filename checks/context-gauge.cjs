// The line below the composer, the context segment of its plate and the section Context of the tab Usage.
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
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
  const panel = app.locator('#usageContext');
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

  // Claude Code: the same parts, but not the text of its thinking.
  await open('Backend');
  await part('prompt').click();
  await part('prompt-0').click();
  assert.match(await panel.locator('[data-key=prompt-0] pre').innerText(), /^You are a coding assistant/);
  assert.match(await panel.innerText(), /Claude Code does not show the text of hidden thinking/);
  if (process.env.SHOT) await page.screenshot({path: process.env.SHOT.replace(/(\.\w+)?$/, '-claude$1')});

  // Other agents tell only the total. The panel shows that much and invents nothing.
  await open('Tax return');
  assert.equal(await panel.locator('.context-part').count(), 0);
  assert.match(await panel.innerText(), /of 272k tokens[^]*Codex reports only the total/);
}

// A real chat: the parts come from the host, and only while the user looks at them.
async function checkReal(page) {
  const folder = '/home/ada/shop', time = new Date().toISOString();
  const report = (used, words) => ({used, size: 200000, parts: [
    {kind: 'prompt', items: [{name: 'Base prompt', tokens: 3000, text: 'You help. <b>'}]},
    {kind: 'talk', items: [{name: 'user', role: 'user', tokens: 1000, text: 'Hello'}, {name: 'assistant', role: 'assistant', tokens: used - 4000, text: words}]}
  ]});
  await page.setViewportSize({width: 1280, height: 800});
  await openWithDisks(page, {talks: {baker: [{from_user: true, text: 'Hello', time}, {from_user: false, text: 'Hi', time}]}, disks: {'': createDisk(folder, {})}});
  await openChat(page, {title: 'Baker', session: 'baker', folder});
  const app = appOf(page);
  await app.locator('#chat', {hasText: 'Hi'}).waitFor();
  const tellTotal = used => page.evaluate(used => tell('baker', {sessionUpdate: 'usage_update', used, size: 200000}), used);
  const chip = app.locator('#contextChip'), panel = app.locator('#usageContext');

  // An older host knows only the total.
  await tellTotal(10000);
  await chip.click();
  await panel.getByText('Pi reports only the total.').waitFor();
  assert.match(await panel.innerText(), /5\.0% used\s+10k of 200k tokens/);
  assert.equal(await panel.locator('.context-part').count(), 0);

  await page.evaluate(report => {window.contexts = {baker: report}}, report(20000, 'First answer'));
  await tellTotal(20000);
  await panel.getByText('Pi estimates the size of each part.').waitFor();
  assert.deepEqual(await panel.locator('.context-part .context-name>b').allInnerTexts(), ['Conversation', 'System prompt']);
  assert.equal(await panel.locator('pre').count(), 0, 'a closed part has its text in the page');
  await panel.locator('[data-key=talk]>summary').press('Enter');
  const answer = panel.locator('[data-key=talk-1]');
  assert.match(await panel.locator('[data-key=talk] .context-items').innerText(), /^Pi\s+First answer\s+16k\s+8\.0%\s+You\s+Hello\s+1k\s+0\.5%$/);
  assert.equal(await panel.locator('[data-key=talk]>summary').evaluate(row => row === document.activeElement), true);
  await answer.locator('summary').click();
  await answer.locator('pre').waitFor();

  // The agent goes on: the open text stays open and gets its new words.
  await page.evaluate(report => {window.contexts = {baker: report}}, report(30000, 'Second answer'));
  await tellTotal(30000);
  await answer.locator('pre', {hasText: 'Second answer'}).waitFor();
  assert.match(await panel.innerText(), /15\.0% used\s+30k of 200k tokens/);
  assert.equal(await chip.innerText(), '15%');
  if (process.env.SHOT) await page.screenshot({path: process.env.SHOT.replace(/(\.\w+)?$/, '-real$1')});
  await answer.locator('summary').click();
  await answer.locator('pre').waitFor({state: 'detached'});

  // An extension changed the last request, and the provider hides the thinking.
  const changed = report(40000, 'Third answer');
  changed.parts[0].items.push({name: 'An extension', tokens: 40, text: 'Be kind', requestOnly: 'added'});
  changed.parts[1].items.push(
    {name: 'thinking', role: 'thinking', tokens: 7000, text: ''},
    {name: 'weather', tokens: 1000, text: 'It rains', requestOnly: 'added'},
    {name: 'user', role: 'user', tokens: 800, text: 'Words of a recording', requestOnly: 'changed', source: 'Circus'},
    {name: 'read', tokens: 0, detail: 'src/pay.js', text: '{"path":"src/pay.js"}', requestOnly: 'removed'});
  await page.evaluate(report => {window.contexts = {baker: report}}, changed);
  await tellTotal(40000);
  const row = words => panel.locator('[data-key=talk] .context-item', {hasText: words});
  await row('Text hidden').waitFor();
  assert.equal(await row('Text hidden').evaluate(row => row.matches('details')), false, 'nothing to open');
  assert.match(await row('weather').innerText(), /^weather\s+Added once\s+It rains\s+1(\.0)?k\s+0\.5%$/);
  assert.match(await row('src/pay.js').innerText(), /^read\s+Removed once\s+src\/pay\.js\s+0\s+0\.0%$/);
  await row('Changed once').locator('summary').click();
  await row('Changed once').getByText('Circus changed this only for the last request. The session keeps the old text.').waitFor();
  await row('Removed once').locator('summary').press('Enter');
  await row('Removed once').getByText('An extension left this out of the last request.').waitFor();
  if (process.env.SHOT) await page.screenshot({path: process.env.SHOT.replace(/(\.\w+)?$/, '-changes$1')});
  await row('Changed once').locator('summary').click();
  await row('Removed once').locator('summary').click();

  // After a compaction Pi does not know the total until the next answer.
  await page.evaluate(report => {window.contexts = {baker: {...report, used: null}}}, report(8000, 'Short'));
  await tellTotal(null);
  await panel.getByText('4.0% used').waitFor();
  assert.equal(await chip.innerText(), '4%');

  // The tokens and the sum of the whole chat. Only with an API key the sum is a cost.
  const spending = app.locator('#usageSpending');
  const spent = {cost: {amount: .264, currency: 'USD'}, cumulativeUsage: {totalTokens: 117500, inputTokens: 116300, cachedReadTokens: 72500, outputTokens: 1200}};
  const tellSpent = fields => page.evaluate(fields => tell('baker', {sessionUpdate: 'usage_update', used: 8000, size: 200000, ...fields}), fields);
  const shows = async (...lines) => {
    for (const line of lines) await spending.getByText(line, {exact: true}).waitFor();
  };
  await shows('Pi does not report the tokens and the cost of a chat.');
  await tellSpent(spent);
  await shows('At API prices', 'Pi does not say if a subscription covers this sum.');
  assert.match(await spending.innerText(), /Input\s+116\.3k\s+of it from the cache\s+72\.5k\s+Output\s+1\.2k\s+At API prices\s+\$0\.26/);
  await tellSpent({_meta: {'app.circus/subscription': false}});
  await shows('Cost', 'The agent reports this sum. The account of the API key pays it.');
  await tellSpent({_meta: {'app.circus/subscription': true}});
  await shows('At API prices', 'Your subscription covers this. You do not pay this sum.');
  if (process.env.SHOT) await page.screenshot({path: process.env.SHOT.replace(/(\.\w+)?$/, '-spending$1')});
  await tellSpent({cumulativeUsage: {...spent.cumulativeUsage, inputTokens: 3657745, cachedReadTokens: 999960}});
  await shows('3.7M', '1M');
  await tellSpent({cost: {amount: .001, currency: 'USD'}});
  await shows('< $0.01');
  await tellSpent({cost: null});
  await shows('Pi does not report the cost.');
  await tellSpent(spent);

  await page.setViewportSize({width: 420, height: 800});
  await panel.waitFor();
  if (process.env.SHOT) await page.screenshot({path: process.env.SHOT.replace(/(\.\w+)?$/, '-narrow$1')});
  assert.ok(await panel.evaluate(view => view.scrollWidth <= view.clientWidth), 'the rows are wider than the tab');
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
    const real = await browser.newPage();
    real.setDefaultTimeout(8000);
    real.on('pageerror', error => errors.push(error.message));
    await checkReal(real);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
