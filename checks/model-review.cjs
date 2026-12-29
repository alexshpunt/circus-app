// Open a 3D model in Review, turn it, comment on its surface and send the place with a picture.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {openFile,modelDrawn} = require('./lib/panel.cjs');

(async () => {
  const browser = await chromium.launch({args:['--enable-unsafe-swiftshader', '--use-angle=swiftshader']});
  try {
    for (const width of [1370, 640]) {
      const page = await browser.newPage({viewport:{width, height:800}}), errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.setDefaultTimeout(15000);
      await page.goto(pathToFileURL('prototype.html').href + '#review');
      const app = page.frameLocator('iframe:visible'), at = selector => app.locator(selector);
      await at('#docFiles').waitFor();
      await openFile(app,'Camera.glb');
      await at('.model-page[data-ready]').waitFor();
      const canvas = at('.model-view canvas');
      const frame = async name => {
        await page.waitForTimeout(700);
        await modelDrawn(app);
        const image = await canvas.screenshot();
        if (process.env.SHOTS && name) await page.screenshot({path:`${process.env.SHOTS}/model-${name}-${width}.png`});
        return image.toString('base64');
      };
      const first = await frame('first');
      const box = await canvas.boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 90, y - 30, {steps:5});
      await page.mouse.up();
      const turned = await frame();
      assert.notEqual(turned, first, 'A drag turns the model');
      await page.mouse.wheel(0, -400);
      assert.notEqual(await frame(), turned, 'The wheel zooms');
      await page.keyboard.press('1');
      const front = await frame('front');
      await page.keyboard.press('KeyW');
      assert.equal(await at('[data-run=wires]').getAttribute('aria-pressed'), 'true');
      assert.notEqual(await frame('wires'), front);
      await page.keyboard.press('KeyW');
      await at('[data-run=grid]').click();
      assert.equal(await at('[data-run=grid]').getAttribute('aria-pressed'), 'false');
      assert.ok(await at('.model-bar').evaluate(el => el.scrollWidth <= el.clientWidth), 'The bar fits');
      assert.ok(!await at('.picture-bar').isVisible() && !await at('.inspect').isVisible());
      // A click on the lens: the number is on the surface and turns with the model.
      const pins = at('.model-view .picture-pin'), menu = at('.review-thread'), input = menu.locator('textarea');
      const shot = async name => {
        await page.waitForTimeout(500);
        if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/model-${name}-${width}.png`});
      };
      const spot = async pin => {const {x, y, width} = await pin.boundingBox(); return [x + width / 2, y]};
      await page.mouse.click(box.x + 4, box.y + 4);
      assert.equal(await pins.count(), 0, 'A click past the model adds nothing');
      await page.mouse.click(x + 10, y);
      await menu.waitFor();
      await shot('menu');
      await page.mouse.click(x + 40, y);
      assert.equal(await pins.count(), 0, 'A mark without a comment goes away');
      await page.mouse.click(x + 10, y);
      await menu.locator('[data-act=comment]').click();
      await input.fill('Too ');
      const before = await spot(pins), menuBox = await menu.boundingBox();
      await page.mouse.move(x, box.y + box.height - 20);
      await page.mouse.down();
      await page.mouse.move(x - 60, box.y + box.height - 20, {steps:5});
      await page.mouse.up();
      await page.waitForTimeout(600);
      assert.ok(Math.abs((await spot(pins))[0] - before[0]) > 10, 'The number follows the model');
      // The comment stays open and keeps the caret.
      await page.keyboard.type('shiny.');
      assert.equal(await input.inputValue(), 'Too shiny.');
      assert.deepEqual(await menu.boundingBox(), menuBox, 'The comment stays in its place');
      await shot('comment');
      await input.press('Enter');
      await at('.model-page').focus();
      await page.keyboard.press('2');
      await shot('side');
      // From behind, the number is weaker.
      for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowRight');
      await shot('behind');
      await pins.and(page.locator('.behind')).waitFor({state:'attached'});
      // The list returns to the view of the comment.
      await at('.review-count').click();
      await at('.review-list .jump-note').last().click();
      await page.waitForTimeout(800);
      // The open list takes some of the height.
      await page.keyboard.press('Escape');
      await at('.review-count').click();
      await page.waitForTimeout(300);
      const back = await spot(pins);
      assert.ok(Math.hypot(back[0] - before[0], back[1] - before[1]) < 4, `The view returns: ${back}, ${before}`);
      await at('.model-page').focus();
      await page.keyboard.press('Control+z');
      assert.equal(await pins.count(), 0);
      await page.keyboard.press('Control+y');
      assert.equal(await pins.count(), 1);
      if (width > 1000) {
        // A quote keeps the number too. It is sent with the message.
        await page.mouse.click(x - 60, y + 20);
        await menu.locator('[data-act=quote]').click();
        assert.equal(await pins.count(), 2, 'A quoted mark stays');
        await shot('quote');
        await at('#composer .ProseMirror:visible, #input:visible').click();
        await page.keyboard.press('Enter');
        await at('#main').evaluate(() => window.demo.clock.step(1000));
        const sent = at('.u-wrap .bubble').last();
        await sent.getByText('Too shiny.').waitFor();
        assert.match(await sent.innerText(), /Camera\.glb[\s\S]*(Lens|Front element|Focus ring), x -?[\d.]+, y -?[\d.]+, z -?[\d.]+ mm, faces front/);
        assert.match(await sent.innerText(), /Camera\.glb · Mark 2\s/);
        assert.equal(await pins.and(at('.sent')).count(), 2);
        assert.equal(await sent.locator('img').count(), 1);
        await shot('sent');
      }
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log('A 3D model turns, shows its views, takes comments on its surface and sends their places.');
  } finally {await browser.close();}
})().catch(error => {console.error(error); process.exitCode = 1;});
