// Changes shows the diff of all files. Blocks, lines and words get comments, and these go to the agent as in Review.
const assert = require('node:assert/strict');
const {openView} = require('./lib/panel.cjs');
const { chromium } = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative,reloadNative} = require('./lib/native.cjs');

const shots = process.env.SHOTS;

async function main() {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true});
  const page = await browser.newPage({viewport:{width:1600,height:900},reducedMotion:'reduce'});
  const errors = [];
  page.on('pageerror',error => errors.push(error.message));
  await openNative(page);
  const app = appOf(page), at = selector => app.locator(selector);
  const shot = async name => {if (shots) await page.screenshot({path:`${shots}/changes-${name}.png`})};
  const file = name => at('.changed-file').filter({has:page.locator(`strong:text-is("${name}")`)});
  const popup = at('#docChanges .review-thread'), count = at('#docChanges .review-count');
  const openChanges = async () => {
    await at('#chat .bubble').first().waitFor();
    await openView(app,'Changes');
    await at('#docChanges').waitFor();
  };

  const row = name => at('#docChanges .tree-row').filter({has:page.locator(`bdi:text-is("${name}")`)});
  const currentRow = () => at('#docChanges .tree-row[aria-current]').evaluateAll(rows => rows.map(entry => entry.querySelector('bdi').textContent).join());
  const topOf = name => file(name).evaluate(card => Math.abs(Math.round(card.getBoundingClientRect().top - card.parentElement.getBoundingClientRect().top)));

  // The files as a tree. In a narrow panel it floats over the diff, in a wide one it stands next to it.
  async function checkTree() {
    const toggle = at('#docChanges .files-toggle'), tree = at('#docChanges .file-tree'), [back,next] = [at('[data-step="-1"]'),at('[data-step="1"]')];
    assert(await tree.isHidden());
    await toggle.click();
    await shot('tree-over');
    assert.deepEqual(await at('#docChanges .tree-row bdi').allInnerTexts(),
      ['All files','docs','payments.md','src/payments','charge.js','gateway.js','pending.js','store.js','test','charge.test.js']);
    assert.deepEqual(await at('.changed-file strong').allInnerTexts(),['payments.md','charge.js','gateway.js','pending.js','store.js','charge.test.js']);
    assert.equal(await currentRow(),'payments.md');
    assert.equal(await row('store.js').locator('.file-sign').getAttribute('aria-label'),'New');
    assert.equal(await row('pending.js').locator('.file-sign').getAttribute('aria-label'),'Deleted');
    // The tree lies over the heads of the files.
    const covers = await tree.evaluate(element => {
      const box = element.getBoundingClientRect();
      return [.1,.3,.5,.7,.9].every(part => element.contains(document.elementFromPoint(box.left + 20,box.top + box.height * part)));
    });
    assert(covers);
    // A click shows only this file. The way back is the row of all files, and the file keeps its place.
    const place = () => at('.diff-view').evaluate(element => element.getBoundingClientRect().right), before = await place();
    const cards = () => at('.changed-file:visible strong').allInnerTexts().then(names => names.join()), all = await cards();
    await row('store.js').click();
    assert(await tree.isHidden(),'A choice closes the floating tree');
    assert.equal(await cards(),'store.js');
    assert.equal(await at('#docChanges .files-count').innerText(),'5 of 6');
    assert.equal(await at('.files-total').innerText(),'+9');
    assert.equal(await place(),before,'The other controls keep their place');
    await shot('one-file');
    await toggle.click();
    await row('All files').click();
    assert.equal(await cards(),all);
    assert((await topOf('store.js')) <= 8);
    assert.equal(await at('#docChanges .files-count').innerText(),'6 files');
    // Escape and a press outside close it too.
    await toggle.click();
    assert.equal(await currentRow(),'store.js');
    await page.keyboard.press('Escape');
    assert(await tree.isHidden() && await at('#docChanges .files-toggle:focus').count());
    await toggle.click();
    await at('.diff-page').click({position:{x:40,y:300}});
    assert(await tree.isHidden());

    await at('#expandPanel').click();
    assert(await tree.isVisible(),'The tree takes the free room');
    // The arrows go through the single files too, and a second click on the file brings all files back.
    await row('charge.js').click();
    await next.click();
    assert.equal(await cards(),'gateway.js');
    assert.equal(await at('#docChanges .tree-row[aria-selected=true]').innerText(),'gateway.js');
    await shot('tree-one-file');
    await page.waitForTimeout(600);
    await row('gateway.js').click();
    assert.equal(await cards(),all);
    assert.equal(await currentRow(),'gateway.js');
    assert.equal(await at('#docChanges .tree-row[aria-selected=true]').innerText(),'All files');
    await next.click();
    assert.equal(await topOf('pending.js'),0);
    // A double click is one click.
    await row('store.js').dblclick();
    assert.equal(await cards(),'store.js');
    await row('All files').click();
    // The last file cannot reach the top, but stays the current one until the user scrolls.
    await next.click();
    await page.evaluate(() => new Promise(requestAnimationFrame));
    assert.equal(await currentRow(),'charge.test.js');
    assert(await next.isDisabled());
    await at('.diff-page').evaluate(element => {element.scrollTop = 0});
    await at('#docChanges .tree-row[aria-current]:has-text("payments.md")').waitFor();
    assert(await back.isDisabled());
    // A folded folder stands for its file.
    await row('src/payments').click();
    assert(await row('gateway.js').isHidden());
    await next.click();
    assert.equal(await currentRow(),'src/payments');
    // The filter looks into folded folders. Escape clears it.
    const filter = tree.locator('input');
    await filter.fill('GATE');
    assert.deepEqual(await at('#docChanges .tree-row:visible bdi').allInnerTexts(),['src/payments','gateway.js']);
    await filter.press('Enter');
    await filter.press('Enter');
    assert.equal(await cards(),'gateway.js');
    await filter.fill('nothing');
    assert(await at('#docChanges .tree-empty').isVisible());
    await filter.press('Escape');
    // Arrows move through the tree and open its folders.
    await filter.press('ArrowDown');
    await page.keyboard.press('Enter');
    assert.equal(await cards(),all);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowRight');
    assert(await row('gateway.js').isVisible());
    await shot('tree-beside');
    // The user can hide the tree, and it stays hidden.
    await toggle.click();
    await at('#expandPanel').click();
    await at('#expandPanel').click();
    assert(await tree.isHidden());
    await toggle.click();
    await at('#expandPanel').click();
    assert(await tree.isHidden());
    await at('.diff-page').evaluate(element => {element.scrollTop = 0});
  }

  await at('#projects').getByTitle('Open Backend',{exact:true}).click();
  await openChanges();
  assert.equal(await at('.changed-file').count(),6);
  assert.equal(await at('#docChanges .files-count').innerText(),'6 files');
  assert.match(await at('.files-total').innerText(),/^\+\d+ −\d+$/);
  await checkTree();
  assert.match(await file('store.js').locator('summary').innerText(),/New/);
  assert.match(await file('pending.js').locator('summary').innerText(),/Deleted/);
  assert.match(await file('payments.md').locator('summary').innerText(),/Renamed from retries\.md/);
  // The name of the tab is whole, and the cards stand in the middle of the panel.
  const cut = await at('.pane-tab button[role=tab]').evaluateAll(tabs => tabs.filter(tab => tab.scrollWidth > tab.clientWidth).length);
  assert.equal(cut,0);
  const gaps = await at('.changed-file').first().evaluate(card => {
    const view = card.closest('#docChanges').getBoundingClientRect(), box = card.getBoundingClientRect();
    return [box.left - view.left,view.right - box.right];
  });
  assert(Math.abs(gaps[0] - gaps[1]) <= 4,'Margins of the cards: ' + gaps);
  await shot('unified');

  // Unchanged lines unfold.
  const gap = file('gateway.js').locator('.code-gap').first(), hidden = gap.locator('.code-row').first();
  assert(!await hidden.isVisible());
  await gap.locator('summary').click();
  assert(await hidden.isVisible());

  // A comment on a whole block.
  const block = file('charge.js').locator('.code-row.added').first();
  await block.hover();
  await shot('hover');
  await block.locator('.change-note').click();
  await popup.waitFor();
  await shot('popup');
  await popup.locator('[data-act=comment]').click();
  await popup.locator('textarea').fill('Explain why the order ID is enough.');
  await popup.locator('textarea').press('Enter');
  assert.equal(await count.innerText(),'1');
  assert.equal(await at('.annotations header').innerText(),'1 annotation');
  assert.equal(await row('charge.js').locator('.tree-notes').textContent(),'1');

  // Side by side, both sides of a line stand level, and the panel gets the room.
  const width = () => at('#docChanges').evaluate(element => element.clientWidth), narrow = await width();
  await at('[data-view=split]').click();
  assert(await width() > narrow,'Split widens the panel');
  await shot('split');
  const uneven = await at('.split-code').evaluateAll(parts => parts.flatMap(part => {
    const [old,fresh] = part.children;
    return [...old.querySelectorAll('.same')].filter(row => {
      const other = fresh.querySelector(`[data-row="${row.dataset.row}"]`);
      return row.checkVisibility() && Math.abs(row.getBoundingClientRect().top - other.getBoundingClientRect().top) > .6;
    });
  }).length);
  assert.equal(uneven,0,'Both sides are level');
  assert(await at('.code-row.review-target').count() > 0,'The comment stays on its lines');

  // A drag over the numbers takes lines of one side only.
  const numbers = file('gateway.js').locator('[data-side=old] .number:visible');
  const removed = file('gateway.js').locator('[data-side=old] .removed .number');
  await removed.first().scrollIntoViewIfNeeded();
  const first = await removed.first().boundingBox(), last = await removed.last().boundingBox();
  assert(await numbers.count() > 3);
  await page.mouse.move(first.x + first.width / 2,first.y + 8);
  await page.mouse.down();
  await page.mouse.move(last.x + last.width / 2,last.y + 8,{steps:4});
  await page.mouse.up();
  await popup.waitFor();
  await shot('lines');
  assert.equal(await at('[data-side=new] .review-current').count(),0);
  await popup.locator('[data-act="👎"]').click();
  assert.equal(await count.innerText(),'2');

  // Words of one line.
  const code = file('store.js').locator('.code-row').nth(2).locator('code');
  await code.scrollIntoViewIfNeeded();
  const word = await code.evaluate(element => {
    const walk = document.createTreeWalker(element,NodeFilter.SHOW_TEXT), range = new Range();
    while (walk.nextNode()) {
      const from = walk.currentNode.data.indexOf('findPayment');
      if (from < 0) continue;
      range.setStart(walk.currentNode,from);range.setEnd(walk.currentNode,from + 11);
      const {left,right,top,height} = range.getBoundingClientRect();
      const box = element.getBoundingClientRect();
      return {from:left - box.left,to:right - box.left,y:top + height / 2 - box.top};
    }
  });
  await code.hover({position:{x:word.from + 1,y:word.y}});
  const box = await code.boundingBox();
  await page.mouse.move(box.x + word.from + 1,box.y + word.y);
  await page.mouse.down();
  await page.mouse.move(box.x + word.to,box.y + word.y,{steps:5});
  await page.mouse.up();
  await popup.waitFor();
  await popup.locator('[data-act=comment]').click();
  await popup.locator('textarea').fill('Say what it returns.');
  await popup.locator('textarea').press('Enter');
  await count.click();
  await shot('list');
  assert.deepEqual(await at('#docChanges .review-list bdi').last().innerText(),'findPayment');

  // The notes and the view stay after a restart.
  await reloadNative(page);
  await at('#projects').waitFor();
  if (!await at('#docChanges').isVisible()) await openChanges();
  assert.equal(await count.innerText(),'3');
  assert.equal(await at('[data-view=split]').getAttribute('aria-checked'),'true');
  await at('[data-view=unified]').click();

  // The agent gets the file, the lines and the code.
  await at('#input').press('Enter');
  const message = at('#chat .u-wrap .bubble').last();
  await message.getByText('Say what it returns.').waitFor();
  const sent = await message.innerText();
  assert.match(sent,/src\/payments\/charge\.js · line 3/);
  assert.match(sent,/\+import \{ findPayment, savePayment \}/);
  assert.match(sent,/src\/payments\/gateway\.js · removed lines? 18/);
  await at('#chat').getByText('I received your comments on the changes.').waitFor();
  await shot('sent');
  await count.click();
  assert.equal(await at('#docChanges .review-list small').allInnerTexts().then(all => all.join()),'Sent,Sent,Sent');

  // A narrow window.
  await page.setViewportSize({width:700,height:700});
  await shot('narrow');
  await at('#docChanges .files-toggle').click();
  await shot('narrow-tree');
  await page.keyboard.press('Escape');
  const overflow = await at('#docChanges').evaluate(element => element.querySelector('.review-bar').scrollWidth - element.clientWidth);
  assert(overflow <= 0,'The bar fits');

  // A chat without changes says so.
  await page.setViewportSize({width:1600,height:900});
  await at('#projects').getByTitle('Open Product name',{exact:true}).click();
  await openChanges();
  await at('#docChanges .no-changes').waitFor();
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('Changes shows the diff in both views, and its comments reach the agent.');
}
main().catch(error => {console.error(error);process.exit(1)});
