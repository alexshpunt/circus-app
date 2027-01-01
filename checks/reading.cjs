// A comment in an earlier message keeps two places in the same chat.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative} = require('./lib/native.cjs');
const comment = require('./lib/reading.cjs');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({viewport:{width:1600,height:480}}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.stack));
  const shot = name => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/reading-${name}.png`});
  try {
    await openNative(page);
    const app = appOf(page),at = selector => app.locator(selector);
    const chat = at('#chat'),toEnd = () => chat.evaluate(node => node.scrollHeight - node.scrollTop - node.clientHeight);
    const choose = async name => {
      await at('#chatOptions').click();
      await at('.chat-options').getByRole('button',{name,exact:true}).click();
      await page.keyboard.press('Escape');
    };
    await at('#projects').getByTitle(/^Open Backend( · |$)/).click();
    await chat.locator('.turn').first().waitFor();
    const {first,top} = await comment(page,app);
    const latest = at('#chat [slot=latest]'),grip = at('#readingGrip');
    const kept = async () => assert.ok(Math.abs((await first.boundingBox()).y - top) < 2,'the paragraph keeps its place');
    await latest.first().waitFor();
    await shot('wide');
    await kept();
    assert.match(await latest.first().innerText(),/Why this order/);
    const field = at('.compose-stack');
    const split = async () => {
      const left = await chat.boundingBox(),right = await latest.first().boundingBox(),box = await field.boundingBox();
      assert.ok(left.x + left.width <= right.x && box.x >= right.x && box.x + box.width <= right.x + right.width + 1,
        JSON.stringify({left,right,box}));
      return left.width;
    };
    const initial = await split();
    await grip.press('ArrowLeft');
    assert.equal(await split(),initial - 16);
    const handle = await grip.boundingBox();
    await page.mouse.move(handle.x,handle.y + 50);
    await page.mouse.down();
    await page.mouse.move(handle.x + 30,handle.y + 50);
    await page.mouse.up();
    assert.equal(await split(),initial + 14);
    await grip.dblclick();
    assert.equal(await split(),initial);
    // Opening the panel takes space from the chat. Closing it restores both columns.
    await require('./lib/panel.cjs').openView(app,'Files');
    await at('#main.split').waitFor();
    await grip.waitFor({state:'hidden'});
    await kept();
    await at('#closePane').click();
    await grip.waitFor();
    await kept();
    await at('#input').fill('What if it fails?');
    await at('#input').press('Enter');
    await latest.nth(1).waitFor();
    await kept();
    await page.setViewportSize({width:620,height:480});
    const back = at('.reading-return');
    await back.waitFor();
    await shot('narrow');
    await back.getByText('Back to reading').click();
    await kept();
    await at('#jump').press('Enter');
    await back.waitFor();
    assert.ok(await toEnd() < 2);
    await page.setViewportSize({width:1600,height:480});
    await grip.waitFor();
    await kept();
    await at('.latest-head button').click();
    assert.equal(await latest.count(),0);
    await kept();
    await comment(page,app,{withDraft:true});
    await grip.waitFor();
    await at('#jump').click();
    await grip.waitFor({state:'hidden'});
    assert.ok(await toEnd() < 2);
    await page.setViewportSize({width:620,height:480});
    // Deliver a comment taller than the chat only after the reader chose to stay at the end.
    await chat.evaluate(() => window.demo.clock.control(true,1));
    await comment(page,app,{text:'Check each step.\n'.repeat(20)});
    await at('#queued .queue-row').filter({hasText:'Check each step.'}).waitFor();
    await at('#jump').click();
    await back.locator('.icon-button').click();
    await back.waitFor({state:'hidden'});
    assert.ok(await toEnd() < 2);
    await chat.evaluate(() => window.demo.clock.step(30000));
    await chat.locator('.bubble').filter({hasText:'Check each step.'}).waitFor();
    assert.ok(await toEnd() < 2,'a queued comment must not scroll back to its first line');
    await chat.evaluate(() => window.demo.clock.control(false,1));
    await page.setViewportSize({width:1600,height:480});
    await comment(page,app);
    await grip.waitFor();
    await chat.hover({position:{x:120,y:25}});
    await page.mouse.wheel(0,5000);
    await grip.waitFor({state:'hidden'});
    assert.ok(await toEnd() < 2);
    await choose('Jump to latest');
    await comment(page,app);
    await at('#jump').waitFor({state:'hidden'});
    assert.equal(await latest.count(),0);
    await choose('Keep place');

    assert.deepEqual(errors,[]);
    console.log('The chat keeps both places across comments, new messages and layout changes.');
  } catch (error) {
    await shot('failure');
    console.error(errors);
    throw error;
  } finally {await browser.close()}
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
