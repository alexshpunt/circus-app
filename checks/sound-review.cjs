// Play a sound in Review, comment on a moment and on a part, take it back and send it.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {openFile} = require('./lib/panel.cjs');

async function check(page, shot, narrow) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(4000);
  await page.goto(pathToFileURL('prototype.html').href + '#review');
  const app = page.frameLocator('iframe:visible'), at = selector => app.locator(selector);
  const key = name => page.keyboard.press(name);
  const open = name => openFile(app,name);
  await at('#docFiles').waitFor();
  await open('Welcome.wav');
  const wave = at('.sound-frame'), bar = at('.sound-page .sound-bar'), pins = at('.sound-frame .picture-pin'), parts = at('.sound-part:not(.moment)');
  const menu = at('.review-thread'), input = menu.locator('textarea'), comment = menu.locator('[data-act=comment]');
  const run = name => bar.locator(`[data-run=${name}]`);
  await wave.waitFor();
  const now = async () => +(await bar.locator('b').innerText()).split(':')[1];
  const spot = async time => {
    const box = await wave.boundingBox();
    return [box.x + time / 8.4 * box.width, box.y + 90];
  };
  const click = async time => page.mouse.click(...await spot(time));
  const drag = async (from, to) => {
    await page.mouse.move(...await spot(from));
    await page.mouse.down();
    await page.mouse.move(...await spot(to), {steps:6});
    await page.mouse.up();
  };
  const until = async (test, text) => {
    // A busy machine starts the sound late.
    for (const end = Date.now() + 10000; Date.now() < end;) {
      if (await test()) return;
      await page.waitForTimeout(50);
    }
    assert.fail(`${text}. ${await now()} s, ${await run('toggle').getAttribute('title')}, menu ${await menu.isVisible()}`);
  };
  const width = () => bar.locator('.review-bar').evaluate(el => el.scrollWidth - el.clientWidth);
  assert.ok(await width() <= 0, 'The player fits');
  // The wave shows the chord that is cut off at the top in red.
  assert.ok(await wave.locator('canvas').evaluate(el => {
    const {data} = el.getContext('2d').getImageData(0, 0, el.width, el.height);
    for (let i = 0; i < data.length; i += 4) if (data[i] > 200 && data[i + 1] < 90 && data[i + 3] > 80) return true;
  }));

  // It plays, stops and steps.
  await key('Space');
  await until(async () => await now() > .3, 'It does not play');
  await key('Space');
  const stopped = await now();
  await page.waitForTimeout(150);
  assert.equal(await now(), stopped);
  await key('KeyS');
  assert.equal(await now(), 0);
  await key('ArrowRight');
  assert.equal(await now(), 1);
  // The slider is under the same times of the wave.
  const rail = await at('.sound-page .sound-bar .film-track').boundingBox();
  for (const time of [.4, 8]) {
    await page.mouse.click((await spot(time))[0], rail.y + rail.height / 2);
    assert.ok(Math.abs(await now() - time) < .06, `The slider shows ${await now()} under ${time}`);
  }
  await run('mute').click();
  assert.equal(await run('mute').getAttribute('title'), 'Unmute');
  await run('mute').click();

  // A quick pause does not break the next start.
  await key('KeyS');
  await run('toggle').evaluate(el => {el.click(); el.click(); el.click();});
  await until(async () => await now() > .2, 'It does not play after a quick pause');
  await key('KeyS');

  // A moment: the small menu first. A click on the wave does not move the playback.
  await click(3.1);
  await menu.waitFor();
  assert.ok(!await input.isVisible());
  assert.equal(await now(), 0);
  await shot('moment');
  await comment.click();
  await input.fill('A click between the notes.');
  await key('Enter');
  assert.equal(await pins.count(), 1);
  // A mark without a comment goes away with its menu. A click beside an open menu only closes it.
  await click(1);
  assert.equal(await pins.count(), 2);
  assert.ok(!await at('.sound-frame .remove-line').isVisible());
  await click(7);
  assert.equal(await pins.count(), 1);
  assert.ok(!await menu.isVisible());
  // With a reaction it stays. A click on its line opens it. The cross takes it away.
  for (const time of [1, 7]) {
    await click(time);
    await menu.locator('[data-act="👍"]').click();
  }
  await shot('marks');
  assert.equal(await pins.count(), 3);
  await click(1);
  await at('.sound-frame .remove-line').click();
  await click(7);
  await at('.sound-frame .remove-line').click();
  assert.equal(await pins.count(), 1);
  // A part: only it plays while the menu is open.
  await drag(5, 5.6);
  await menu.waitFor();
  assert.equal(await parts.count(), 1);
  // The edge of a new part moves too.
  await drag(5.6, 6);
  assert.ok(await menu.isVisible());
  await drag(6, 5.6);
  const box = await menu.boundingBox(), band = await parts.boundingBox();
  assert.ok(box.y + box.height <= band.y + 1 || box.y >= band.y + band.height - 1 || box.x >= band.x + band.width - 1 || box.x + box.width <= band.x + 1, 'The menu covers the part');
  await comment.click();
  await input.fill('Too loud.');
  await run('toggle').click();
  await until(async () => await now() > 5.1, 'The part does not play');
  await until(async () => await run('toggle').getAttribute('title') === 'Play (Space)', 'The part does not end');
  assert.ok(Math.abs(await now() - 5.6) < .1, 'It stops at the end of the part');
  assert.equal(await input.inputValue(), 'Too loud.');
  await shot('part');
  await input.press('Enter');
  assert.equal(await pins.count(), 2);

  // The edge of a part and a pin move. Undo returns them.
  const wide = async () => (await parts.boundingBox()).width, before = await wide();
  await drag(5.6, 6.2);
  assert.ok(await wide() > before * 1.5, 'The edge moves');
  await key('Control+z');
  assert.ok(Math.abs(await wide() - before) < 1);
  await key('Control+z');
  assert.equal(await pins.count(), 1);
  await key('Control+y');
  assert.equal(await pins.count(), 2);
  // A click inside a part opens its comment.
  await click(5.45);
  assert.equal(await input.inputValue(), 'Too loud.');
  await key('Escape');

  // M marks what plays now. A quote names the file and the time.
  await key('End');
  await key('KeyM');
  await menu.waitFor();
  await menu.locator('[data-act=quote]').click();
  assert.equal(await pins.count(), 3, 'A quoted mark stays');
  if (narrow) return assert.deepEqual(errors, []);
  const draft = at('#composer .ProseMirror:visible, #input:visible');
  assert.match(await draft.innerText(), /Welcome\.wav · Mark 3\s+Moment, 0:08\.40/);
  await draft.click();
  await key('Enter');
  await at('#main').evaluate(() => window.demo.clock.step(1000));
  const sent = at('.u-wrap .bubble').last();
  await until(async () => /Moment, 0:03\.\d+[\s\S]*A click between the notes\.[\s\S]*Part, 0:05\.00–0:05\.60[\s\S]*Too loud\./.test(await sent.innerText()), 'The message has no times');
  assert.equal(await pins.and(at('.sent')).count(), 3);
  await shot('sent');
  assert.deepEqual(errors, []);
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [1370, 640]) {
      const page = await browser.newPage({viewport:{width, height:800}});
      await check(page, async name => {
        if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/sound-${name}-${width}.png`});
      }, width < 1000);
      await page.close();
    }
    console.log('A sound plays, takes comments on moments and parts, and sends their times.');
  } finally {await browser.close();}
})().catch(error => {console.error(error); process.exitCode = 1;});
