// Exercise a local HTML review under the iframe policy used by Plannotator.
const { readFileSync } = require('node:fs');
const assert = require('node:assert/strict');
const { chromium } = require('./lib/browser.cjs');

async function check(browser, html) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(5000);
  // Match the floating tools in annotation mode. A covered button must fail a real click.
  await page.setContent(`<!doctype html><style>
    body{margin:0}iframe{width:100vw;height:100dvh;border:none;display:block}
    aside,header{position:fixed;top:12px}
    aside{left:0;width:34px;height:118px}
    header{right:12px;width:192px;height:38px}
    </style>
    <iframe sandbox="allow-scripts allow-modals"></iframe><aside></aside><header></header>`);
  await page.locator('iframe').evaluate((frame, html) => { frame.srcdoc = html; }, html);
  const review = page.frameLocator('iframe');
  const app = review.frameLocator('iframe:visible');
  try {
    await app.locator('#topic:not(:empty)').waitFor();
    await review.locator('#tools').selectOption('example');
    await app.locator('#chat > :visible').first().waitFor();
    const sent = app.locator('#chat .turn .u-wrap .bubble').first();
    assert.equal(await sent.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)');
    const reply = app.locator('#chat .reply').first();
    const surface = el => getComputedStyle(el).backgroundColor;
    assert.equal(await reply.evaluate(surface), 'rgba(0, 0, 0, 0)');
    assert.equal(await reply.evaluate(el => getComputedStyle(el).padding), '0px');
    // One time in plain text for both sides.
    assert.equal(await app.locator('#chat .u-time span').first().evaluate(surface), 'rgba(0, 0, 0, 0)');
    assert.equal(await app.locator('#chat .reply-wrap').first().locator('.r-meta').count(), 0);
    await app.locator('#file').setInputFiles({
      name: 'pixel.gif',
      mimeType: 'image/gif',
      buffer: Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64'),
    });
    await app.locator('#shelf img').click();
    await app.locator('#imageViewer[open] img').evaluate(image => image.decode());
    await page.keyboard.press('Escape');
    await app.locator('#shelf .remove-image').click();
    const caption = app.locator('#caption');
    const topic = await app.locator('#topic').textContent();
    assert.equal(await caption.textContent(), topic);
    assert.equal(await caption.locator('svg').count(), 0);
    const title = await caption.getAttribute('title');
    assert.ok(title.startsWith(topic + ' — '));
    assert.equal(await review.locator('iframe:visible').getAttribute('title'), title);
    await caption.dblclick();
    await app.locator('#titlebar.restored').waitFor();
    await app.locator('#maximize').click();
    await app.locator('#titlebar.restored').waitFor({ state: 'hidden' });
    await app.locator('#menuBtn').click();
    await app.locator('#menuBtn[aria-expanded=true]').waitFor();
    await page.keyboard.press('Escape');
    await app.locator('#menuBtn[aria-expanded=true]').waitFor({ state: 'hidden' });
    await app.locator('#minimize').click();
    await review.locator('iframe:not([hidden])').waitFor();
    assert.equal(await review.locator('iframe[hidden]').count(), 1);
    await review.locator('#windows').selectOption({ index: 1 });
    await app.locator('#chat > :visible').first().waitFor();
    const scene = review.locator('#scene');
    await scene.selectOption('fail');
    await app.locator('#retryLaunch').click();
    await app.locator('#retryLaunch').waitFor({ state: 'hidden' });
    await page.keyboard.press('Escape');
    await app.locator('#input:enabled').waitFor();
    assert.ok(await app.locator('#input').inputValue());
    await scene.selectOption('playback');
    await review.locator('#next:enabled').waitFor();
    await review.locator('#next').click();
    await app.locator('#chat > :visible').first().waitFor();
  } finally {
    assert.deepEqual(errors, []);
  }
}

(async () => {
  const html = readFileSync(process.argv[2] || 'prototype.html', 'utf8');
  const browser = await chromium.launch();
  try {
    await check(browser, html);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
