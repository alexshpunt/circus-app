// Opening a block scrolls only as much as it needs and never moves the pressed line out of the view.
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('./lib/browser.cjs');

const settle = page => page.waitForTimeout(350);

// Where the header and its block are in the areas that scroll, and how far these have scrolled.
const measure = header => header.evaluate(el => {
  const areas = [];
  for (let node = el.parentElement; node; node = node.parentElement) {
    if (node.matches('.col,#list')) areas.push(node);
  }
  const {top} = el.getBoundingClientRect();
  const {bottom} = el.parentElement.getBoundingClientRect();
  return {top,bottom,areas:areas.map(area => {
    const box = area.getBoundingClientRect();
    const covered = parseFloat(getComputedStyle(area).scrollPaddingBottom) || 0;
    return {top:box.top,bottom:box.bottom-covered,scroll:area.scrollTop};
  })};
});

async function open(page,header) {
  const name = await header.innerText();
  await header.click({position:{x:4,y:8}});
  await settle(page);
  const after = await measure(header);
  for (const area of after.areas) {
    assert.ok(after.top >= area.top-1 && after.top < area.bottom,name+': the pressed line left the view '+JSON.stringify(after));
  }
  const [inner] = after.areas;
  assert.ok(after.bottom <= inner.bottom+1 || after.top-inner.top <= 10,name+': more of the block could show '+JSON.stringify(after));
  return after;
}

(async () => {
  const browser = await chromium.launch();
  try {
    const url = pathToFileURL('prototype.html').href;
    const errors = [];
    const start = async (hash,height) => {
      const page = await browser.newPage({viewport:{width:1280,height}});
      page.on('pageerror',error => errors.push(error.message));
      await page.goto(url+hash);
      const app = page.frameLocator('iframe:visible');
      await app.locator('#modelChip').waitFor();
      return {page,app};
    };

    // A low window: every group and step in turn, then close them again.
    const low = await start('#history',560);
    const groups = low.app.locator('#chat .work-group');
    let moved = 0;
    for (let i = 0; i < await groups.count(); i++) {
      const group = groups.nth(i);
      if (!await group.evaluate(el => el.open)) await open(low.page,group.locator(':scope > summary'));
      const steps = group.locator('.call > summary, .thought > summary');
      for (const j of new Set([0,await steps.count()-1])) {
        const step = steps.nth(j);
        await step.scrollIntoViewIfNeeded();
        await settle(low.page);
        const before = await measure(step);
        const after = await open(low.page,step);
        if (after.areas.some((area,n) => area.scroll > before.areas[n].scroll+1)) moved++;
        // Pressing the same line again closes it and keeps it in view.
        await step.click({position:{x:4,y:8}});
        await settle(low.page);
        const closed = await measure(step);
        assert.ok(closed.top >= closed.areas[0].top-1 && closed.top < closed.areas[0].bottom,'a closed step left the view');
      }
    }
    // An opened group shows all its steps. Only the chat scrolls.
    const inner = await low.app.locator('#chat .turn *').evaluateAll(all => all.filter(el =>
      el.scrollHeight > el.clientHeight+1 && /auto|scroll/.test(getComputedStyle(el).overflowY) && !el.matches('pre')).length);
    assert.equal(inner,0,'something scrolls inside the chat');
    assert.ok(moved > 0,'no step needed a scroll, so the check proves nothing');

    // A wheel turn stops the movement.
    const last = low.app.locator('#chat .work-group[open] .call > summary').last();
    await last.scrollIntoViewIfNeeded();
    await last.click({position:{x:4,y:8}});
    await low.page.mouse.wheel(0,-60);
    await settle(low.page);
    const stopped = (await measure(last)).areas[0].scroll;
    await settle(low.page);
    assert.equal((await measure(last)).areas[0].scroll,stopped);
    await low.page.close();

    // If the opened block fits, nothing moves.
    const high = await start('#history',1400);
    const group = high.app.locator('#chat .work-group').first();
    const summary = group.locator(':scope > summary');
    await summary.scrollIntoViewIfNeeded();
    const before = await measure(summary);
    const after = await open(high.page,summary);
    assert.equal(after.top,before.top);
    assert.equal(after.areas[0].scroll,before.areas[0].scroll);
    await high.page.close();

    // New work and the end of the work leave an opened step where it is.
    const live = await start('#work',560);
    const running = live.app.locator('#chat .work-group[data-live=true]').last();
    const id = await running.locator('.call').last().getAttribute('id');
    const step = live.app.locator(`[id="${id}"] > summary`);
    const {top} = await open(live.page,step);
    for (let i = 0; i < 4; i++) await live.page.getByRole('button',{name:/^Step/}).first().click();
    await settle(live.page);
    assert.equal(await running.count(),0,'the work ended');
    assert.ok(await step.isVisible(),'the opened step vanished with its group');
    // The chat scrolls by whole pixels, and the rows above have parts of a pixel. So both ends can round.
    assert.ok(Math.abs((await measure(step)).top-top) < 2,'the opened step moved');
    await live.page.close();

    // The group folds after the work for a reader who follows it, and stays for one who scrolled up.
    for (const away of [false,true]) {
      const {page,app} = await start('#work',420);
      const group = app.locator('#chat .work-group[data-live=true]').last();
      const key = await group.getAttribute('data-work');
      if (away) {
        await group.hover();
        await page.mouse.wheel(0,-60);
        await settle(page);
      }
      for (let i = 0; i < 4; i++) await page.getByRole('button',{name:/^Step/}).first().click();
      const done = app.locator(`#chat [data-work="${key}"]`);
      assert.equal(await done.getAttribute('data-live'),'false');
      assert.equal(await done.evaluate(el => el.open),away);
      await page.close();
    }

    assert.deepEqual(errors,[]);
    console.log('Opened blocks show with the smallest scroll, and the pressed line stays in view.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
