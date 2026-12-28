// Pointing at a call or focusing it reveals its actions without moving or hiding its text.
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const {openView} = require('./lib/panel.cjs');
const { chromium } = require('./lib/browser.cjs');

const layout = row => row.evaluate(summary => [...summary.children].map(part => {
  const {left,top,width,height} = part.getBoundingClientRect();
  const {left:rowLeft,top:rowTop} = summary.getBoundingClientRect();
  return [part.className || part.tagName,left-rowLeft,top-rowTop,width,height].join(' ');
}));

async function checkRow(page,row,action) {
  await row.scrollIntoViewIfNeeded();
  await page.mouse.move(0,0);
  const rest = await layout(row);
  const duration = row.locator('time').nth(1);
  const actions = row.getByTitle(action);
  const opacity = value => actions.evaluate((el,value) => getComputedStyle(el).opacity === value,value);
  assert.ok(await opacity('0'));

  await row.hover();
  assert.ok(await opacity('1'));
  // The buttons that show stand together, without a hole for one that does not show.
  const gaps = await row.locator('.call-actions').evaluate(box => [...box.children].filter(button => button.checkVisibility({visibilityProperty:true}))
    .map(button => button.getBoundingClientRect()).map(({left},index,all) => index ? Math.round(left - all[index-1].right) : null).slice(1));
  assert.ok(gaps.length > 0 && gaps.every(gap => gap === gaps[0] && gap < 12),'gaps between the buttons: '+gaps);
  assert.ok(!await duration.textContent() || await duration.isVisible());
  assert.deepEqual(await layout(row),rest);

  await page.mouse.move(0,0);
  await row.focus();
  await page.keyboard.press('Tab');
  assert.ok(await opacity('1'));
  assert.deepEqual(await layout(row),rest);
}

// Names and Thinking share a column and a style, durations share a right edge, all text shares a baseline.
async function checkColumns(steps) {
  const found = await steps.evaluate(root => {
    const values = {starts:new Set(),ends:new Set(),names:new Set(),baselines:new Set(),fonts:new Set()};
    const add = (name,value) => values[name].add(Math.round(value*2)/2);
    for (const summary of root.querySelectorAll('.call > summary, .thought > summary')) {
      const top = summary.getBoundingClientRect().top;
      const name = summary.querySelector('strong');
      const {color,fontWeight} = getComputedStyle(name);
      values.names.add(color+fontWeight);
      add('starts',name.getBoundingClientRect().left);
      if (summary.parentElement.matches('.thought')) continue;
      const duration = summary.querySelectorAll('time')[1];
      add('ends',duration.getBoundingClientRect().right);
      for (const part of summary.querySelectorAll('time, strong, .argument')) {
        const probe = document.createElement('span');
        probe.style.cssText = 'display:inline-block;width:0;height:0';
        part.prepend(probe);
        add('baselines',probe.getBoundingClientRect().bottom-top);
        probe.remove();
        const {fontFamily,fontSize} = getComputedStyle(part);
        values.fonts.add(fontFamily+fontSize);
      }
    }
    return Object.fromEntries(Object.entries(values).map(([name,set]) => [name,[...set]]));
  });
  for (const [name,values] of Object.entries(found)) assert.equal(values.length,1,name+': '+values);
}

// Every step highlights under the pointer.
async function checkHover(page,steps) {
  const fill = block => block.evaluate(el => getComputedStyle(el).backgroundColor);
  // The example session has no failed call.
  await steps.locator('.call').nth(1).evaluate(el => el.classList.add('failed'));
  for (const selector of ['.thought > summary','.call:not(.failed) > summary','.call.failed > summary']) {
    const block = steps.locator(selector).first();
    await block.scrollIntoViewIfNeeded();
    await page.mouse.move(0,0);
    const rest = await fill(block);
    await block.hover();
    assert.notEqual(await fill(block),rest,selector);
  }
}

async function main() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({viewport:{width:1280,height:800}});
    await page.goto(pathToFileURL('prototype.html').href + '#history');
    const app = page.frameLocator('iframe:visible');
    await app.locator('#input').waitFor();
    if (await app.locator('#actToggle').isVisible()) await openView(app,'History');
    const group = app.locator('#chat .work-group').first();
    if (await group.getAttribute('open') === null) await group.locator('> summary').click();
    // Blocks with a summary start folded.
    const headings = await app.locator('#activity .work-block:not([open]) > .work-mark').all();
    for (const heading of headings.reverse()) await heading.click({position:{x:4,y:8}});

    // Chat and History show a step the same way.
    for (const [name,steps] of Object.entries({history:app.locator('#activity'),chat:group})) {
      await checkColumns(steps);
      const row = steps.locator('.call > summary').first();
      await checkRow(page,row,'Copy');
      await checkRow(page,steps.locator('.thought > summary').first(),'Copy thinking');
      await checkHover(page,steps);

      // The actions overlap the argument, so make sure they receive the pointer.
      await row.hover();
      await row.getByTitle('Copy').click({timeout:3000});
      await app.locator('.pop.show').waitFor();
      if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/call-rows-${name}.png`});
      await page.keyboard.press('Escape');

      // An opened step is one box. Its text and its time stay in the columns of the closed rows.
      const columns = () => row.evaluate(summary => {
        const [start,end] = [...summary.querySelectorAll(':scope > time')].map(el => el.getBoundingClientRect());
        return [start.left,end.right].map(Math.round);
      });
      const closed = await columns();
      await row.click({position:{x:4,y:8}});
      assert.deepEqual(await columns(),closed,name);
      const box = await row.evaluate(summary => {
        const {left,right} = summary.parentElement.getBoundingClientRect();
        const list = summary.closest('.work-list').getBoundingClientRect();
        return [list.left-left,right-list.right].map(Math.round);
      });
      assert.deepEqual(box,[6,6],name);
      await row.click({position:{x:4,y:8}});
    }
    console.log('Steps line up and stay in place on hover and focus, in chat and in History.');
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
