const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');

const prototype = pathToFileURL(path.resolve('prototype.html')).href;
const spoken = 'Review the latest changes and summarize the open questions.';

async function open(page) {
  await page.goto(prototype + '#projects');
  await page.reload();
  const app = appOf(page);
  await app.locator('#projects').getByTitle('Open Product name', {exact: true}).click();
  await app.locator('#paneTitle:enabled').filter({hasText: 'Product name'}).waitFor();
  return app;
}

async function checkRecording(page) {
  const app = await open(page);
  const input = app.locator('#input');
  const shell = app.locator('.draft-shell');
  const mic = app.locator('#dictate');
  const keep = app.locator('#keepTake');
  const place = async target => {
    const {x, y, width, height} = await target.boundingBox();
    return [x, y, width, height].map(Math.round);
  };

  // The buttons keep the places of the usual ones, and the composer keeps its size.
  const before = [await place(shell), await place(app.locator('#attach')), await place(mic), await place(app.locator('#send'))];
  await mic.click();
  await app.locator('#dictation .time').getByText('0:01').waitFor();
  const during = [await place(shell), await place(app.locator('#dropTake')), await place(keep), await place(app.locator('#sendTake'))];
  assert.deepEqual(during, before);

  // Escape discards the recording. The draft gets no text.
  await page.keyboard.press('Escape');
  await app.locator('#dictation').waitFor({state: 'hidden'});
  assert.equal(await input.inputValue(), '');

  // The text lands at the cursor, and the draft stays visible during the recording.
  await input.fill('Hello. Thanks.');
  await input.evaluate(el => el.setSelectionRange(6, 6));
  await mic.click();
  assert.ok(await input.isVisible());
  await page.keyboard.press('Enter');
  await app.getByText('Transcribing…').waitFor();
  await app.locator('#dictation').waitFor({state: 'hidden'});
  assert.equal(await input.inputValue(), `Hello. ${spoken} Thanks.`);
  assert.ok(await input.evaluate(el => el === document.activeElement));

  // One press turns the recording into text and sends it.
  await input.fill('');
  await mic.click();
  await app.locator('#sendTake').click();
  await app.locator('.bubble').filter({hasText: spoken}).waitFor();
  assert.equal(await input.inputValue(), '');
}

// A call runs by itself: both sides reach the chat, and one button ends it.
async function checkCall(page) {
  const app = await open(page);
  const row = app.locator('#call');
  await app.locator('#input').fill('');
  await app.locator('#send').click();
  assert.equal(await row.getByRole('button').count(), 1);
  await app.locator('.bubble').filter({hasText: 'How does the chat work?'}).waitFor();
  await row.getByText('Speaking').waitFor();
  await row.locator('.agent').first().waitFor();
  await app.getByText('Your message starts a turn').waitFor();
  await page.keyboard.press('Escape');
  await row.waitFor({state: 'hidden'});
  await app.getByText('Interrupted.').waitFor();
  assert.ok(await app.locator('#send').isVisible());
}

async function checkFailure(page) {
  await page.goto(prototype);
  await page.reload();
  await page.locator('#scene').selectOption('dictate-fail');
  await page.locator('#replay').click();
  const app = page.frameLocator('iframe:visible');
  const retry = app.locator('#retryTake');
  await retry.waitFor();
  assert.ok(await app.locator('.take-wave i').count() > 50, 'The recording is lost');
  await page.locator('#play').click();
  await retry.click();
  await app.locator('#dictation').waitFor({state: 'hidden'});
  assert.equal(await app.locator('#input').inputValue(), spoken);
}

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({viewport: {width: 1100, height: 700}});
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await checkRecording(page);
    await checkCall(page);
    await checkFailure(page);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
