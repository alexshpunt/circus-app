// Exercise the Website sample without a recording, network or live agent.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {openFile} = require('./lib/panel.cjs');
const {appOf} = require('./lib/app.cjs');

async function check(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(4000);
  await page.goto(pathToFileURL('prototype.html').href + '#review');
  const app = appOf(page);
  const at = selector => app.locator(selector);
  const click = selector => at(selector).click();
  const key = name => page.keyboard.press(name);
  const panel = at('#main');
  const active = async name => assert.equal(await panel.getAttribute('data-pane'), name);
  const input = at('.review-thread textarea');
  const composer = '#composer .ProseMirror:visible, #input:visible';
  const last = () => at('#chat .u-wrap .bubble').last().innerText();
  const step = ms => panel.evaluate((_, ms) => window.demo.clock.step(ms), ms);
  await at('#docFiles').waitFor();
  await panel.evaluate(() => window.demo.clock.control(true, 1));
  await active('docFiles');
  assert.equal(await at('#paneTitle').innerText(), 'Website');
  const measure = selector => at(selector).evaluateAll(nodes =>
    nodes.filter(n => n.getClientRects().length).map(n => {
      const button = n.getBoundingClientRect(), icon = n.querySelector('svg').getBoundingClientRect();
      return {window:n.matches('.window-control'), size:[button.width,button.height,icon.width,icon.height]};
    }));
  const actions = [...await measure('#minimize'),...await measure('#sidebarToggle'),
    ...await measure('.pane-head button:not(.tab *,#paneTitle)')];
  // The buttons are equal, and so are their icons. Only the window buttons have signs of their own size.
  for (const {window,size} of actions) {
    assert.deepEqual(size, actions.find(a => a.window === window).size);
    assert.deepEqual(size.slice(0,2), actions[0].size.slice(0,2));
  }
  const grip = at('#divider');
  const width = async () => Number(await grip.getAttribute('aria-valuenow'));
  const start = await width();
  await grip.press('ArrowLeft');
  assert.equal(await width(), start + 16);
  await grip.press('Enter');
  assert.equal(await width(), start);

  await click('.billing button:last-child');
  assert.equal(await at('.cycle').last().innerText(), '$240 per year');
  await click('.plans section:last-child button');
  await click('.trial button');
  await click('.trial-length');
  assert.match(await at('.thread-body').innerText(), /without a card/);
  await key('Escape');
  await click(composer);
  await page.keyboard.type('Keep this message.');
  const checkDraft = async () => assert.equal(await at('#input').inputValue(), 'Keep this message.');
  const popup = at('.feedback-popup:visible');
  async function select(selector) {
    const target = at(selector);
    await target.scrollIntoViewIfNeeded();
    const box = await target.boundingBox();
    const [offset,width,height] = await target.evaluate(el => {
      const range = new Range();
      range.selectNodeContents(el);
      const rect = range.getClientRects()[0];
      return [rect.left - el.getBoundingClientRect().left,rect.width,rect.height];
    });
    const x = box.x + offset, y = box.y + height / 2;
    await page.mouse.move(x + 1, y);
    await page.mouse.down();
    await page.mouse.move(x + width - 1, y, {steps:10});
    await page.mouse.up();
    await popup.waitFor();
  }
  const toolbar = () => popup.evaluate(el => {
    const {width,height} = el.getBoundingClientRect();
    // Each drawing of a colored icon has gradients with a number of its own.
    return {width,height,html:el.querySelector('.tools').outerHTML.replace(/(SVG\w+)-\d+/g,'$1')};
  });
  const comment = async () => {
    assert.ok(!await input.isVisible());
    await popup.locator('[data-act=comment]').click();
    await input.waitFor();
  };
  await select('#chat .reply .response strong:text-is("Yearly")');
  const reference = await toolbar();
  await key('Escape');
  await select('.pricing h1');
  assert.deepEqual(await toolbar(), reference);
  await key('Tab');
  await key('ArrowRight');
  await key('Enter');
  await input.fill('Change the heading.');
  await input.press('Enter');
  await click('.annotations header button');
  await click('.inspect');
  await click('.plans section:last-child button');
  assert.ok(!await at('.trial').isVisible());
  assert.deepEqual(await toolbar(), reference);
  await comment();
  await input.fill('Use a shorter label.');
  await click('[data-act=send]');
  await checkDraft();
  assert.match(await last(), /Use a shorter label/);
  assert.doesNotMatch(await last(), /Keep this|heading/);
  assert.equal(await at('.feedback-item').count(), 1);

  await click('#chat a[href="#pricing-md"]');
  await select('.review-page .md h1');
  await comment();
  await input.fill('How much per year?');
  await input.press('Control+Enter');
  await click('.thread-status button');
  assert.equal(await input.inputValue(), 'How much per year?');
  await page.context().setOffline(true);
  await click('.thread-status button');
  await step(1100);
  assert.match(await at('.thread-status').innerText(), /No connection/);
  await page.context().setOffline(false);
  await click('.thread-status button');
  await openFile(app,'Pricing.html');
  await step(1100);
  await click('.review-count');
  await at('.review-list .jump-note').last().click();
  assert.match(await at('.thread-body').innerText(), /\$240/);
  await input.fill('Explain annual billing.');
  await click('[data-act=save]');
  await checkDraft();
  assert.equal(await at('.feedback-item').count(), 2);
  await at('.annotations .jump-note').first().click();
  assert.equal(await input.inputValue(), 'Change the heading.');
  await input.fill('Simplify the heading.');
  await input.press('Enter');
  await key('Control+j');
  await active('');
  await key('Control+j');
  await active('docFiles');
  await at('#tab-docFiles').press('Delete');
  await active('');
  await click('#chat a[href="#pricing-html"]');
  await active('docFiles');
  await click(composer);
  await key('Enter');
  await click('[data-click=cancel]');
  await checkDraft();
  await click(composer);
  await key('Enter');
  await step(1000);
  for (const term of ['Keep this message.','Simplify the heading.','Explain annual billing.','Pricing.html','Brief.md']) {
    assert.ok((await last()).includes(term),term);
  }
  assert.ok(!await at('.annotations').isVisible());
  assert.deepEqual(errors, []);
}

(async () => {
  const browser = await chromium.launch({ignoreDefaultArgs:['--hide-scrollbars']});
  try {
    await check(await browser.newPage({viewport:{width:1370,height:760},deviceScaleFactor:1.5}));
  } finally { await browser.close(); }
})().catch(err => {console.error(err);process.exitCode=1;});
