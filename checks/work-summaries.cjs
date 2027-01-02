// With work summaries, which is the default, History reads like a table of contents. Off in the settings
// brings the durations back.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { pathToFileURL } = require('node:url');
const {openView} = require('./lib/panel.cjs');
const { chromium } = require('./lib/browser.cjs');

(async () => {
  const browser = await chromium.launch();
  try {
    const errors = [];
    for (const width of [1280,620]) {
      const page = await browser.newPage({viewport:{width,height:800}});
      page.on('pageerror',error => errors.push(error.message));
      await page.goto(pathToFileURL('prototype.html').href+'#review');
      const app = page.frameLocator('iframe:visible');
      await app.locator('#chat .work-group').first().waitFor({state:'attached'});
      await openView(app,'History');
      const block = app.locator('#activity .work-block').first();
      const isOpen = () => block.evaluate(el => el.open);
      const summarize = async on => {
        await page.keyboard.press('Control+,');
        // The sidebar with the sections can be in the page around this one.
        await app.locator('#settings [data-section=summaries]').dispatchEvent('click');
        await app.locator('#settings').getByRole('radio',{name:on ? 'With a summary' : 'Without a summary'}).check();
        await page.keyboard.press('Escape');
      };
      assert.equal(await block.locator('.work-summary').count(),1,'summaries are on by default');
      await summarize(false);
      assert.equal(await block.locator('.work-heading').textContent(),'Worked for 4s');
      assert.equal(await isOpen(),true);

      await summarize(true);
      const line = block.locator('.work-summary');
      assert.equal((await line.textContent()).trim(),'Built the pricing page from the brief');
      assert.equal(await block.locator('.work-mark > time').textContent(),'4s');
      assert.equal(await isOpen(),false,'a block with a summary starts folded');
      // The chat shows the same line, and its steps end where the duration ends.
      const group = app.locator('#chat .work-group').first();
      const heading = group.locator(':scope > summary');
      assert.equal(await heading.textContent(),await block.locator('.work-mark').textContent());
      assert.equal(await heading.locator('.work-jump').getAttribute('title'),'Show in history');

      // Next to the reply the line is as faint as "Worked for 4s".
      await page.mouse.move(0,0);
      for (const part of ['.work-summary','time']) {
        assert.match(await heading.locator(part).evaluate(el => getComputedStyle(el).color),/\/ 0\.5\)$/);
      }
      // In a narrow window History covers the chat.
      if (await heading.isVisible()) {
        await heading.locator('.work-summary').click();
        assert.equal(await group.evaluate(el => el.open),true);
        assert.equal(await isOpen(),false,'the chat and History fold apart');
        const end = selector => group.locator(selector).first().evaluate(el => el.getBoundingClientRect().right);
        assert.ok(Math.abs(await end('.summarized > time')-await end('.call > summary > time:nth-of-type(2)')) < 1);
        await heading.locator('.work-summary').click();
      } else assert.equal(width,620);

      // The arrow shows without a move of the text.
      const places = () => block.locator('.work-mark').evaluate(el => [...el.children].filter(part => !part.matches('.work-jump')).map(part => {
        const {left,top,width} = part.getBoundingClientRect();
        return [left,top,width];
      }));
      await page.mouse.move(0,0);
      const rest = await places();
      await line.hover();
      assert.equal(await block.locator('.work-jump').evaluate(el => getComputedStyle(el).opacity),'1');
      assert.deepEqual(await places(),rest);
      await line.click();
      assert.equal(await isOpen(),true);
      // The duration ends where the durations of the steps end.
      const right = selector => block.locator(selector).first().evaluate(el => el.getBoundingClientRect().right);
      assert.ok(Math.abs(await right('.work-mark > time')-await right('.call > summary > time:nth-of-type(2)')) < 1);
      await line.click();
      assert.equal(await isOpen(),false);

      await summarize(false);
      assert.equal(await block.locator('.work-heading').textContent(),'Worked for 4s');
      assert.equal(await group.locator('.work-heading').textContent(),'Worked for 4s');
      await page.close();
    }
    // Folded lines keep one distance. Work that was stopped gets no line, because it could sound finished.
    {
      const page = await browser.newPage({viewport:{width:1280,height:800}});
      page.on('pageerror',error => errors.push(error.message));
      await page.goto(pathToFileURL('prototype.html').href+'#history');
      const app = page.frameLocator('iframe:visible');
      await app.locator('#chat .work-summary').first().waitFor({state:'attached'});
      if (!await app.locator('#activity').isVisible()) await openView(app,'History');
      const gaps = await app.locator('#activity .work-block').evaluateAll(all => all.slice(1).map((block,i) =>
        Math.round((block.getBoundingClientRect().top-all[i].getBoundingClientRect().bottom)*10)/10));
      assert.equal(new Set(gaps).size,1,'the distances differ: '+gaps);

      await page.goto('about:blank');
      await page.goto(pathToFileURL('prototype.html').href+'#work');
      await app.locator('#chat .now').first().waitFor({state:'attached'});
      await app.locator('#send').click();
      if (!await app.locator('#activity').isVisible()) await openView(app,'History');
      for (const column of ['#chat .work-group','#activity .work-block']) {
        const last = app.locator(column).last();
        assert.match(await last.locator('.work-heading').textContent(),/^Stopped after [\dms ]+$/);
        assert.equal(await last.locator('.work-summary').count(),0);
      }
      assert.equal(await app.locator('#chat .notice').count(),0,'the notice repeats the heading');
      await page.close();
    }
    // A session that was saved without the lines takes them from the sample.
    const source = readFileSync('src/work-group/summaries.js','utf8');
    const example = JSON.parse(readFileSync('src/example.json','utf8')).turns;
    const workSummary = new Function('settingsSource','real','host',source+';return workSummary')(
      {settings:() => ({summaries:{enabled:true}})},null,{example});
    const {summaries,...saved} = example[1];
    assert.equal(workSummary(saved,{id:'work:user',state:'done'}),summaries.user);
    assert.equal(workSummary({...saved,recorded:false},{id:'work:user',state:'done'}),'','new work has no line');
    assert.deepEqual(errors,[]);
    console.log('Summaries turn History into a table of contents, and Off brings the durations back.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
