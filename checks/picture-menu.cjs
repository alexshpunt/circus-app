// The menu of a point and of a drawing: the same first step, a place that covers nothing, a way back and a quote.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');

const inside = (a, b, slack = 1) => a.left >= b.left - slack && a.top >= b.top - slack && a.right <= b.right + slack && a.bottom <= b.bottom + slack;
const meets = (box, [x, y], edge = 3) => x > box.left - edge && x < box.right + edge && y > box.top - edge && y < box.bottom + edge;

async function check(page, shot) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(4000);
  await page.goto(pathToFileURL('prototype.html').href + '#review');
  const at = selector => page.frameLocator('iframe:visible').locator(selector);
  const key = name => page.keyboard.press(name);
  await at('#docFiles').waitFor();
  await at('#main').evaluate(() => window.demo.clock.control(true, 1));
  await at('#chat a[href="#pricing-png"]').click();
  const photo = at('.picture-frame img'), menu = at('.review-thread'), input = menu.locator('textarea');
  const pins = at('.picture-pin').filter({visible:true}), lines = at('.picture-frame .hit');
  await photo.waitFor();
  const rect = async locator => {
    const {x, y, width, height} = await locator.boundingBox();
    return {left:x, top:y, right:x + width, bottom:y + height};
  };
  const place = async ([x, y]) => {
    const box = await photo.boundingBox();
    return [box.x + x * box.width, box.y + y * box.height];
  };
  const click = async (...point) => page.mouse.click(...await place(point));
  const drag = async (from, to) => {
    await page.mouse.move(...await place(from));
    await page.mouse.down();
    await page.mouse.move(...await place(to), {steps:8});
    await page.mouse.up();
  };

  // A point has the small menu first. Comment opens the field, Comment again goes back and keeps the text.
  await click(.5, .4);
  await menu.waitFor();
  assert.ok(!await input.isVisible());
  await shot('point');
  const comment = menu.locator('[data-act=comment]');
  await comment.click();
  await input.fill('Not lost');
  await comment.click();
  assert.ok(!await input.isVisible());
  await comment.click();
  assert.equal(await input.inputValue(), 'Not lost');
  await input.fill('');
  await comment.click();
  await menu.locator('[data-act=close]').click();
  assert.equal(await pins.count(), 0);

  // A quote names the file and the place. The point stays as long as the message has the quote.
  await click(.5, .4);
  await menu.locator('[data-act=quote]').click();
  const draft = at('#composer .ProseMirror:visible, #input:visible');
  assert.match(await draft.innerText(), /Mobile\.png · Mark 1\s+Point, x \d+, y \d+/);
  assert.equal(await pins.count(), 1);
  // The point goes away with the last quote. Undo in the message returns both.
  await key('Backspace');
  assert.equal(await pins.count(), 0, 'A mark without uses goes away');
  await key('Control+z');
  assert.match(await draft.innerText(), /Mobile\.png · Mark 1/);
  assert.equal(await pins.count(), 1, 'Undo returns the mark');
  // With a comment it stays without the quote too.
  await pins.click();
  await input.fill('Keep');
  await key('Enter');
  await draft.click();
  await key('Backspace');
  assert.doesNotMatch(await draft.innerText(), /Mobile/);
  assert.equal(await pins.count(), 1);
  await key('Control+z');
  await pins.click();
  await menu.getByText('Remove', {exact:true}).click();
  assert.equal(await pins.count(), 1, 'The quote keeps the mark without the comment');
  // Remove takes the quote out of the message.
  await pins.click();
  assert.match(await menu.locator('.thread-status').innerText(), /Quoted/);
  await menu.getByText('Remove', {exact:true}).click();
  assert.equal(await pins.count(), 0);
  assert.doesNotMatch(await draft.innerText(), /Mobile/);

  // The menu is in the panel, next to the drawing and never over it.
  const cases = {
    arrow:[[.3, .3, .6, .5], [.6, .5, .3, .3], [.3, .5, .6, .3], [.6, .3, .3, .5], [.5, .3, .5, .55], [.5, .55, .5, .3],
      [.2, .4, .8, .4], [.8, .4, .2, .4], [.5, .8, .5, .99], [.5, .2, .5, .01], [.8, .5, .99, .6], [.3, .5, .01, .6]],
    box:[[.2, .3, .8, .5], [.3, .7, .9, .98], [.02, .02, .98, .98]],
    oval:[[.2, .3, .8, .5]]
  };
  for (const [tool, list] of Object.entries(cases)) {
    await at(`[data-tool=${tool}]`).click();
    for (const [x, y, u, v] of list) {
      const name = tool + ' ' + [x, y, u, v], from = await place([x, y]), to = await place([u, v]);
      await drag([x, y], [u, v]);
      await menu.waitFor();
      const box = await rect(menu), large = tool === 'box' && x < .1;
      await shot(name.replaceAll(/[ ,]/g, '-'));
      assert.ok(inside(box, await rect(at('.review-stage:visible'))), name + ' is outside the panel');
      if (tool === 'arrow') {
        for (let k = 0; k <= 40; k++) assert.ok(!meets(box, from.map((n, i) => n + (to[i] - n) * k / 40)), name + ' is covered');
        // It is at the end where the pointer went up. A tall picture continues below the panel, so the visible end counts.
        const stage = await rect(at('.review-stage:visible')), end = [to[0], Math.min(to[1], stage.bottom)];
        const away = Math.hypot(Math.max(0, box.left - end[0], end[0] - box.right), Math.max(0, box.top - end[1], end[1] - box.bottom));
        // At the top and bottom of a panel the menu stands beside the end. Without the room for it, it is at the other end.
        const hasRoom = Math.max(end[0] - stage.left, stage.right - end[0]) > box.right - box.left + 14;
        assert.ok(away < 45 || [.01, .99].includes(v) && !hasRoom, name + ' is ' + Math.round(away) + 'px away');
      } else if (!large) {
        assert.ok(box.top >= Math.max(from[1], to[1]) || box.bottom <= Math.min(from[1], to[1]), name + ' is covered');
      }
      await comment.click();
      assert.ok(inside(await rect(menu), await rect(at('.review-stage:visible'))), name + ': the comment is outside the panel');
      await comment.click();
      await key('Escape');
      await key('Control+z');
      // A box over a line can take two steps back.
      for (let i = 0; i < 3 && await lines.count(); i++) await key('Control+z');
      assert.equal(await lines.count(), 0, name + ' stays');
    }
  }
  assert.deepEqual(errors, []);
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [1370, 1800]) {
      const page = await browser.newPage({viewport:{width, height:860}});
      await check(page, async name => {
        if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/menu-${name}-${width}.png`});
      });
      await page.close();
    }
    console.log('The menu of a point and a drawing covers nothing, goes back from a comment and quotes the place.');
  } finally {await browser.close();}
})().catch(error => {console.error(error); process.exitCode = 1;});
