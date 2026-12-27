// Review a video and a GIF frame by frame: find a frame, draw on it and send the key frames.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {openFile} = require('./lib/panel.cjs');

async function check(page, shot, narrow) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(4000);
  await page.goto(pathToFileURL('prototype.html').href + '#review');
  const app = page.frameLocator('iframe:visible');
  const at = selector => app.locator(selector);
  const key = name => page.keyboard.press(name);
  await at('#docFiles').waitFor();
  await at('#main').evaluate(() => window.demo.clock.control(true, 1));
  const file = name => openFile(app,name);
  if (narrow) await file('Switch.mp4');
  else await at('#chat a[href="#pricing-mp4"]').click();
  const bar = at('.film-bar:visible'), canvas = at('.picture-frame canvas:visible'), input = at('.review-thread textarea');
  const lines = at('.review-page:visible .hit'), pins = at('.review-page:visible .picture-pin').filter({visible:true});
  const frame = async () => +await bar.locator('.film-frame b').textContent();
  const run = name => bar.locator(`[data-run=${name}]`);
  const pixels = () => canvas.evaluate(el => el.toDataURL());
  const until = async (test, what) => {
    for (let i = 0; i < 100; i++) {
      if (await test()) return;
      await page.waitForTimeout(40);
    }
    assert.fail(what);
  };
  const place = async (x, y) => {
    const box = await canvas.boundingBox();
    return [box.x + x * box.width, box.y + y * box.height];
  };
  const click = async (x, y) => page.mouse.click(...await place(x, y));
  const drag = async (from, to) => {
    await page.mouse.move(...await place(...from));
    await page.mouse.down();
    await page.mouse.move(...await place(...to), {steps:6});
    await page.mouse.up();
  };
  const go = async n => {
    await bar.locator('input').fill(String(n - 1));
    assert.equal(await frame(), n);
  };

  // Steps by buttons and keys. They end at the first and the last frame.
  assert.equal(await frame(), 1);
  await shot('film');
  // The player is directly under the frame and as wide. Under a tall frame it stays in view.
  const near = async () => {
    const [a, b] = [await canvas.boundingBox(), await bar.boundingBox()];
    assert.ok(Math.abs(a.x - b.x) < 2 && Math.abs(a.width - b.width) < 2, 'same width');
    return b.y - a.y - a.height;
  };
  const gap = await near();
  assert.ok(gap >= 0 && gap < 12, 'gap ' + gap);
  const edges = await bar.locator('.film-rate').boundingBox(), whole = await bar.boundingBox();
  assert.ok(edges.x + edges.width <= whole.x + whole.width + 1, 'speed is inside');
  const view = page.viewportSize();
  await page.setViewportSize({width:view.width, height:520});
  await shot('film-low');
  // The frame gets smaller, so all of it and the player are in view. The drawings have the size of the frame.
  const low = await bar.boundingBox(), small = await canvas.boundingBox(), sheet = await at('.review-page:visible .picture-frame').boundingBox();
  assert.ok(low.y + low.height <= 520 && low.y >= small.y + small.height, 'in view');
  assert.ok(Math.abs(small.width / small.height - 1.6) < .02 && Math.abs(sheet.width - small.width) < 1, 'same shape');
  await page.setViewportSize(view);
  const first = await pixels();
  await run('next').click();
  assert.equal(await frame(), 2);
  await key('ArrowRight');
  await key('Shift+ArrowRight');
  assert.equal(await frame(), 13);
  assert.notEqual(await pixels(), first);
  await key('Comma');
  await key('ArrowLeft');
  await run('back').click({modifiers:['Shift']});
  assert.equal(await frame(), 1);
  assert.equal(await pixels(), first);
  await key('ArrowLeft');
  assert.equal(await frame(), 1);
  await key('End');
  assert.equal(await frame(), 120);

  // Play from the end starts again. Space stops, Stop goes to the start. A press on the frame only stops.
  await key('Space');
  await until(async () => await frame() > 5 && await frame() < 100, 'plays');
  await key('Space');
  const still = await frame();
  await page.waitForTimeout(150);
  assert.equal(await frame(), still);
  await key('k');
  await until(async () => await frame() !== still, 'plays again');
  await click(.5, .5);
  const stopped = await frame();
  await page.waitForTimeout(150);
  assert.equal(await frame(), stopped);
  assert.ok(!await input.isVisible());
  await run('stop').click();
  assert.equal(await frame(), 1);

  // Slower: the same time shows fewer frames.
  await bar.locator('.film-rate').click();
  await shot('film-speed');
  await app.getByText('0.1×', {exact:true}).filter({visible:true}).last().click();
  assert.equal(await bar.locator('.film-rate').innerText(), '0.1×');
  await run('toggle').click();
  await page.waitForTimeout(700);
  await run('toggle').click();
  assert.ok(await frame() >= 2 && await frame() < 9, 'slow: ' + await frame());
  for (let i = 0; i < 3; i++) await key('Shift+Period');
  assert.equal(await bar.locator('.film-rate').innerText(), '1×');

  // Later first: the message has the order of time.
  await go(44);
  await at('[data-tool=box]').click();
  await drag([.5, .34], [.9, .93]);
  await key('Escape');
  await key('Escape');
  assert.equal(await lines.count(), 1);
  await go(36);
  assert.equal(await lines.count(), 0);
  await click(.2, .5);
  await at('.review-thread [data-act=comment]').click();
  await input.fill('The price is not a number.');
  // The keys belong to the text now.
  await key('ArrowLeft');
  assert.equal(await frame(), 36);
  await key('Enter');
  await drag([.5, .4], [.7, .55]);
  await key('Escape');
  await key('Escape');
  assert.equal(await pins.count(), 1);
  assert.equal(await bar.locator('.film-marks button').count(), 2);
  await shot('film-marked');
  // The frame stays in place between frames with and without drawings.
  const box = await canvas.boundingBox();
  await key('ArrowRight');
  assert.equal(await pins.count(), 0);
  assert.deepEqual(await canvas.boundingBox(), box);
  await key('BracketRight');
  assert.equal(await frame(), 44);
  await key('BracketLeft');
  assert.equal(await frame(), 36);
  await bar.locator('.film-marks button').last().click();
  assert.equal(await frame(), 44);
  // Drawings are hidden in motion.
  await key('Space');
  assert.ok(!await lines.first().isVisible());
  await key('Space');

  // Undo shows the frame of the change.
  await go(100);
  await key('Control+z');
  assert.equal(await frame(), 36);
  assert.equal(await lines.count(), 0);
  assert.equal(await pins.count(), 1);
  await key('Control+z');
  assert.equal(await pins.count(), 0);
  await key('Control+z');
  assert.equal(await frame(), 44);
  assert.equal(await lines.count(), 0);
  for (let i = 0; i < 3; i++) await key('Control+y');
  assert.equal(await frame(), 36);
  assert.equal(await lines.count(), 1);
  assert.equal(await pins.count(), 1);

  // A drag in motion draws on the frame of the press.
  await go(60);
  await key('Space');
  await until(async () => await frame() > 62, 'plays');
  await drag([.1, .1], [.3, .3]);
  const drawn = await frame();
  assert.equal(await lines.count(), 1);
  await key('Control+z');
  assert.equal(await frame(), drawn);
  assert.equal(await lines.count(), 0);

  // The list goes to the frame of its annotation. Another file stops the film and hides the player.
  await go(1);
  await at('.review-count').click();
  await at('.review-list button').filter({hasText:'The price is not a number.'}).click();
  assert.equal(await frame(), 36);
  await key('Escape');
  await at('.review-count').click();
  await file('Mobile.png');
  assert.equal(await at('.film-bar:visible').count(), 0);
  assert.ok(await at('[data-step=undo]').isDisabled());

  // A GIF repeats and has its own times.
  await file('Saving.gif');
  assert.equal(await bar.locator('.film-frame').innerText(), '1 / 20');
  await key('End');
  assert.match(await bar.locator('.film-time').innerText(), /^0:01\.88 \/ 0:02\.78$/);
  await key('Shift+Period');
  await key('Space');
  await until(async () => await frame() === 1 || await frame() === 2, 'starts');
  await until(async () => await frame() > 15, 'goes on');
  await until(async () => await frame() < 10, 'repeats');
  await key('KeyS');
  await go(18);
  await click(.42, .7);
  await at('.review-thread [data-act=comment]').click();
  await input.fill('The tick is too low.');
  await shot('gif');
  await key('Enter');

  // The agent gets one marked picture for each key frame, in the order of time, then its comments.
  if (narrow) await at('#panelHeader button:visible').first().click();
  await at('#composer .ProseMirror:visible, #input:visible').click();
  await key('Enter');
  await at('#main').evaluate(() => window.demo.clock.step(1000));
  const sent = at('#chat .u-wrap .bubble').last();
  assert.equal(await sent.locator('img').count(), 3);
  const words = await sent.innerText();
  assert.match(words, /Switch\.mp4 · 0:01\.167, frame 36 of 120 · Comment 1[^]*not a number\.[^]*0:01\.167, frame 36 of 120 · Drawing[^]*0:01\.433, frame 44 of 120 · Drawing/);
  assert.match(words, /Saving\.gif · 0:01\.680, frame 18 of 20 · Comment 1[^]*too low\./);
  const sizes = await sent.locator('img').evaluateAll(all => Promise.all(all.map(async img => {await img.decode(); return img.naturalWidth})));
  assert.deepEqual(sizes, [960, 960, 480]);
  await shot('film-sent');
  if (narrow) await at('#chat a[href="#pricing-mp4"]').click();
  else await file('Switch.mp4');
  await key('BracketLeft');
  assert.equal(await bar.locator('.film-marks .sent').count(), 2);
  assert.ok(await at('[data-step=undo]').isDisabled());
  assert.deepEqual(errors, []);
}

(async () => {
  const browser = await chromium.launch({ignoreDefaultArgs:['--hide-scrollbars']});
  try {
    for (const width of [1370, 640]) {
      const page = await browser.newPage({viewport:{width,height:860}});
      const shot = name => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/${name}-${width}.png`});
      await check(page, shot, width < 681).catch(async err => {await shot('failed'); throw err});
      await page.close();
    }
    console.log('A video and a GIF stop at any frame, keep its drawings and send the key frames.');
  } finally { await browser.close(); }
})().catch(err => {console.error(err);process.exitCode=1;});
