// History has the blocks of the chat, and every heading and step of the chat leads to its place there.
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const {openView} = require('./lib/panel.cjs');
const { chromium } = require('./lib/browser.cjs');

// The blocks of one column: the heading and the steps, without the prefix of the column.
const blocksOf = (app,selector) => app.locator(selector).evaluateAll(blocks => blocks.map(block => ({
  key:block.dataset.work,
  heading:block.querySelector('.work-heading,.work-summary').textContent,
  steps:[...block.querySelectorAll('.call,.thought')].map(step => step.id.replace(/^(side|inline)-/,''))
})));

const headingAt = group => group.evaluate(el => [...el.querySelector('summary').children].slice(0,2).map(part => {
  const {left,top,width} = part.getBoundingClientRect();
  return [left,top,width];
}));

// The target must be in the free part of its column and lit up.
async function checkTarget(app,id,name) {
  const target = app.locator(id.startsWith('#') ? id : `[id="${id}"]`);
  const found = await target.evaluate(el => {
    const column = el.closest('.col');
    const box = el.getBoundingClientRect(), area = column.getBoundingClientRect();
    const lit = el.wasLit;
    el.wasLit = false;
    return {top:box.top,bottom:box.bottom,start:area.top,end:area.bottom,lit};
  });
  assert.ok(found.lit,name+': not highlighted');
  assert.ok(found.top >= found.start-1 && found.top < found.end-20,name+': out of the view '+JSON.stringify(found));
  assert.ok(found.bottom <= found.end+1 || found.top-found.start < 12,name+': more of it could show '+JSON.stringify(found));
  // The panel that opens for the jump must not follow the latest content instead.
  await target.page().waitForTimeout(250);
  assert.ok(Math.abs(await target.evaluate(el => el.getBoundingClientRect().top)-found.top) < 1,name+': moved after the jump');
}

(async () => {
  const browser = await chromium.launch();
  try {
    const errors = [];
    let most = 0;
    const start = async (hash,width) => {
      const page = await browser.newPage({viewport:{width,height:800}});
      page.on('pageerror',error => errors.push(error.message));
      // The highlight is short, and a busy machine can look too late.
      await page.addInitScript(() => {
        const {animate} = Element.prototype;
        Element.prototype.animate = function(...how) {
          this.wasLit = true;
          return animate.apply(this,how);
        };
      });
      await page.goto(pathToFileURL('prototype.html').href+hash);
      const app = page.frameLocator('iframe:visible');
      await app.locator('#chat .work-group').first().waitFor({state:'attached'});
      return {page,app};
    };
    // The plain window, then the right panel next to the chat and in place of it.
    for (const [scene,width] of [['#history',1280],['#review',1280],['#review',620]]) {
      const {page,app} = await start(scene,width);
      const chat = await blocksOf(app,'#chat .work-group');
      assert.ok(chat.length);

      const history = app.locator('#activity');
      if (!await history.isVisible()) assert.equal(await history.locator('.call').count(),0,'History draws its steps before the user opens it');
      const close = async () => { if (await app.locator('#activity:visible,#documents:visible').count()) await page.keyboard.press('Control+j'); };
      for (const [i,{key,heading,steps}] of chat.entries()) {
        await close();
        const group = app.locator('#chat .work-group').nth(i);
        const summary = group.locator(':scope > summary');
        const arrow = summary.locator('.work-jump');
        await summary.scrollIntoViewIfNeeded();
        await page.mouse.move(0,0);
        const rest = await headingAt(group);
        assert.equal(await arrow.evaluate(el => getComputedStyle(el).opacity),'0');
        await summary.hover();
        assert.equal(await arrow.evaluate(el => getComputedStyle(el).opacity),'1');
        assert.deepEqual(await headingAt(group),rest,'the arrow moved the heading');
        const gap = await summary.evaluate(el => el.querySelector('.work-jump').getBoundingClientRect().left-el.querySelector('.chevron').getBoundingClientRect().right);
        assert.ok(gap >= 0 && gap < 12,'the arrow is not next to the chevron: '+gap);
        const open = await group.evaluate(el => el.open);
        await arrow.click();
        assert.equal(await group.evaluate(el => el.open),open,'the arrow folded the group');
        assert.ok(await history.isVisible());
        assert.ok(await app.locator(`[id="block-${key}"]`).evaluate(el => el.open),'the arrow left the block folded');
        await checkTarget(app,'block-'+key,heading);
        // The way back: the heading in History, then each step.
        const mark = app.locator(`[id="block-${key}"] > .work-mark`);
        await mark.hover();
        await mark.locator('.work-jump').click();
        await checkTarget(app,`#chat .work-group[data-work="${key}"]`,'back to '+heading);
        assert.ok(await group.evaluate(el => el.open),'the way back left the group folded');

        for (const step of new Set([steps[0],steps.at(-1)])) {
          await close();
          if (!await group.evaluate(el => el.open)) await summary.click({position:{x:4,y:8}});
          const row = app.locator(`[id="inline-${step}"] > summary`);
          await row.scrollIntoViewIfNeeded();
          await row.hover();
          await row.locator('[data-jump-call]').click();
          await checkTarget(app,'side-'+step,step);
          const back = app.locator(`[id="side-${step}"] > summary`);
          await back.hover();
          await back.locator('[data-jump-call]').click();
          await checkTarget(app,'inline-'+step,'back to '+step);
        }
      }
      assert.deepEqual(await blocksOf(app,'#activity .work-block'),chat);
      // The arrow below a reply leads to all blocks of that reply. No example reply has two, so the
      // first one gets the block of the next.
      await app.locator('#chat').evaluate(root => {
        const [first,second] = root.querySelectorAll('.work-group');
        if (second) first.after(second);
      });
      for (const reply of await app.locator('#chat .reply-wrap').all()) {
        const keys = await reply.locator('.work-group').evaluateAll(all => all.map(el => 'block-'+el.dataset.work));
        if (!keys.length) continue;
        await close();
        const blocks = app.locator('#activity .work-block');
        await blocks.evaluateAll(all => { for (const el of all) el.wasLit = false; });
        await reply.locator('.acts button').first().click();
        const lit = await blocks.evaluateAll(all => all.filter(el => el.wasLit).map(el => el.id));
        assert.deepEqual(lit,keys);
        await checkTarget(app,keys[0],'reply');
        most = Math.max(most,keys.length);
      }
      await page.close();
    }
    assert.ok(most > 1,'no reply has two blocks, so the check proves less');

    // A step that opens in one column leaves the other as it was.
    {
      const {page,app} = await start('#history',1280);
      if (!await app.locator('#activity').isVisible()) await openView(app,'History');
      const group = app.locator('#chat .work-group').first();
      if (!await group.evaluate(el => el.open)) await group.locator(':scope > summary').click({position:{x:4,y:8}});
      // Blocks with a summary start folded.
      const headings = await app.locator('#activity .work-block:not([open]) > .work-mark').all();
      for (const heading of headings.reverse()) await heading.click({position:{x:4,y:8}});
      const opened = selector => app.locator(selector+' :is(.call,.thought)[open]').count();
      for (const kind of ['.call','.thought']) await group.locator(kind+' > summary').first().click({position:{x:4,y:8}});
      await page.waitForTimeout(100);
      assert.deepEqual([await opened('#chat'),await opened('#activity')],[2,0]);
      for (const kind of ['.call','.thought']) await app.locator('#activity '+kind+' > summary').last().click({position:{x:4,y:8}});
      await page.waitForTimeout(100);
      assert.deepEqual([await opened('#chat'),await opened('#activity')],[2,2]);
      // A heading in History folds only its block. The jump to a step inside opens it again.
      const block = app.locator('#activity .work-block').first();
      const foldedBlocks = () => app.locator('#activity .work-block:not([open])').count();
      assert.equal(await foldedBlocks(),0);
      await block.locator('.work-mark').click({position:{x:4,y:8}});
      assert.equal(await block.evaluate(el => el.open),false);
      assert.equal(await foldedBlocks(),1);
      assert.equal(await group.evaluate(el => el.open),true,'the block folded the group in the chat');
      const row = group.locator('.call > summary').first();
      await row.hover();
      await row.locator('[data-jump-call]').click();
      assert.equal(await foldedBlocks(),0);
      await checkTarget(app,await group.locator('.call').first().evaluate(el => el.id.replace('inline','side')),'step in a folded block');
      await page.close();
    }

    // A turn without steps leaves nothing in History, and no arrow leads there.
    {
      const {page,app} = await start('#history',1280);
      if (!await app.locator('#activity').isVisible()) await openView(app,'History');
      await app.locator('#send').click();
      await page.getByRole('button',{name:/Play$/}).click();
      await app.locator('.bubble').filter({hasText:'How does the chat work?'}).waitFor();
      await app.locator('#endCall').click();
      const turn = app.locator('#chat .turn').filter({hasText:'How does the chat work?'});
      const arrows = turn.locator('.acts > .iconbtn:first-child');
      assert.ok(await arrows.count());
      assert.equal(await arrows.filter({visible:true}).count(),0);
      assert.equal(await app.locator('#activity .a-turn').last().isVisible(),false);
      await page.close();
    }

    // Live work has its heading in both columns, also after it ends.
    const {page,app} = await start('#work',1280);
    if (!await app.locator('#activity').isVisible()) await openView(app,'History');
    const compare = async () => assert.deepEqual(await blocksOf(app,'#activity .work-block'),await blocksOf(app,'#chat .work-group'));
    await compare();
    assert.ok(await app.locator('#activity .work-block[data-live=true]').count());
    for (let i = 0; i < 4; i++) {
      await page.getByRole('button',{name:/^Step/}).first().click();
      await page.waitForTimeout(100);
      await compare();
    }
    assert.equal(await app.locator('#activity .work-block[data-live=true]').count(),0);

    assert.deepEqual(errors,[]);
    console.log('History has the blocks of the chat, and the arrows lead to them and to every step.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
