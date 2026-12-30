// A step says what the agent did. Edits show their diff, failures show without a click, and a script
// can be read.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { pathToFileURL } = require('node:url');
const {openView} = require('./lib/panel.cjs');
const { chromium } = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');

// The formatter changes only the space between tokens.
function checkFormat() {
  const source = ['highlight','format'].map(name => readFileSync('src/steps/'+name+'.js','utf8')).join('\n');
  const {formatScript} = new Function(source+';return {formatScript}')();
  const cases = {
    'const a=1;let b=a?-a:[1,2];': 'const a = 1;\nlet b = a ? -a : [1, 2];',
    'for(let i=0;i<3;i++)go(i)': 'for (let i = 0; i < 3; i++) go(i)',
    'if(a){b();c()}else d(x=>!x)': 'if (a) {\n  b();\n  c()\n} else d(x => !x)',
    'text(s.split(/[/"]/g).map(p=>`${p}{`))': 'text(s.split(/[/"]/g).map(p => `${p}{`))',
    'const {x,...rest}=y??{};z(rest)': 'const { x, ...rest } = y ?? {};\nz(rest)',
    'a(1);// one\nb()': 'a(1); // one\nb()',
    // The harness can cut a script short. Then it stays as it is.
    'await go({a:1,b:': 'await go({a:1,b:',
  };
  for (const [from,to] of Object.entries(cases)) assert.equal(formatScript(from),to);
  for (const file of ['src/steps/diff.js','src/steps/results.js','src/playback.js']) {
    const code = readFileSync(file,'utf8');
    new Function(formatScript(code));
    assert.notEqual(formatScript(code),code,file+' was not formatted');
  }
}

async function main() {
  checkFormat();
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({viewport:{width:1280,height:900}});
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror',error => errors.push(error.message));
    await page.goto(pathToFileURL('prototype.html').href + '#projects');
    const app = appOf(page);
    await app.locator('#projects').getByTitle('Open Backend',{exact:true}).click();
    await app.locator('#paneTitle:enabled').waitFor();
    if (!await app.locator('#activity').isVisible()) {
      await app.locator('#input').click();
      await openView(app,'History');
    }
    const open = async details => {
      if (await details.getAttribute('open') === null) await details.locator('> summary').click({position:{x:20,y:8}});
    };

    // Chat and History say the same.
    for (const block of ['#chat .work-group','#activity .work-block']) {
      const work = app.locator(block).last();
      await open(work);
      const calls = work.locator('.call');
      assert.deepEqual(await calls.locator('> summary > strong').allTextContents(),
        ['Read 2 files','Searched','Changed 3 files','Ran','Edited','Ran','Clicked'],block);

      // The script comes first, then its parts at the same left edge.
      const script = calls.nth(2),files = script.locator('.action-row');
      const starts = await script.locator('.call-content').evaluate(el => [...el.querySelectorAll(':scope > .tool-section > summary, .action-row > summary')]
        .map(row => [row.textContent.trim().split(/\s/)[0],row.getBoundingClientRect().left]));
      assert.equal(starts[0][0],'Script');
      assert.equal(new Set(starts.map(([,left]) => left)).size,1);

      // The files of a change and what failed are visible without a click.
      assert.equal(await script.locator('> summary > .step-failed').textContent(),'1 failed');
      assert.deepEqual(await files.locator('strong').allTextContents(),['store.js','charge.js','gateway.js','webhook.js']);
      assert.ok(await files.nth(3).locator('> summary .errc').isVisible());
      assert.equal(await script.locator('> summary > .change-count').textContent(),'+17 −3');
      assert.equal(await calls.nth(3).locator('> summary .errc').textContent(),'exit 1');

      // Only a file with an unusual fate says so.
      assert.deepEqual(await files.locator('.fate').allTextContents(),['New']);

      // A diff has the numbers of the lines, marks the changed words and folds what did not change.
      await open(files.nth(1));
      const diff = files.nth(1).locator('.diff');
      assert.equal(await diff.locator('.code-row.added').count(),6);
      assert.equal(await diff.locator('.code-row.removed .number').textContent(),'10');
      assert.equal((await diff.locator('.code-row.added mark').allTextContents()).join(''),', { key: order.id }');
      const hidden = diff.getByText('return gateway.refund(payment.id);');
      assert.equal(await hidden.isVisible(),false);
      await open(diff.locator('.code-gap'));
      assert.ok(await hidden.isVisible());

      // The script is there for who wants it, one statement in a line.
      await open(script.locator('.call-content > .tool-section'));
      const code = script.locator('.call-content > .tool-section');
      const lines = await code.locator('.code-row code').allTextContents();
      assert.ok(lines.includes("const dir = 'src/payments/';"));
      assert.ok(lines.includes('  try {'));
      assert.match(await code.locator('.code-gap > summary').textContent(),/^\d+ more lines$/);

      // The row of the step stays in view over its parts and under the bar of History, and a part that opens stops below it.
      await open(files.nth(0));
      await page.waitForTimeout(400);
      const place = await files.nth(0).evaluate(el => {
        const row = el.closest('.call').firstElementChild,column = el.closest('#chat,#activity');
        const below = el.getBoundingClientRect().top >= row.getBoundingClientRect().bottom-1;
        column.scrollTop += el.getBoundingClientRect().top-column.getBoundingClientRect().top;
        const bar = column.querySelector('.history-bar')?.getBoundingClientRect();
        return {below,gap:Math.round(row.getBoundingClientRect().top-(bar?.bottom ?? column.getBoundingClientRect().top))};
      });
      assert.deepEqual(place,{below:true,gap:0},block);

      // A search marks what it found, and a failed command ends with the reason.
      await open(calls.nth(1));
      assert.equal((await calls.nth(1).locator('mark').allTextContents()).join(''),'charge('.repeat(5));
      await open(calls.nth(3));
      // The row names the command, so the step does not repeat it while it fits.
      const [clipped,repeated] = await calls.nth(3).evaluate(el => [el.firstElementChild.classList.contains('clipped'),
        el.querySelector('.whole-target').offsetHeight > 0]);
      assert.equal(repeated,clipped);
      assert.ok(await calls.nth(3).getByText('AssertionError: expected 1 charge, got 2').isVisible());
      assert.equal(await calls.nth(3).getByText('keeps the total (1 ms)').isVisible(),false);

      // A tool without a kind says what it did and on what. Its arguments and its picture are inside.
      const click = calls.nth(6);
      assert.match(await click.locator('> summary').textContent(),/Clicked.*button “Pay again” · Shop/);
      await open(click);
      assert.deepEqual(await click.locator('.step-input dt').allTextContents(),['window','target']);
      // A long result says only its length until the user opens it.
      const result = click.locator('.tool-section').last(),text = result.getByText('- row 40 of the page');
      assert.match(await result.locator('> summary').textContent(),/Result 41 lines/);
      assert.equal(await text.isVisible(),false);
      await open(result);
      assert.ok(await text.isVisible());
      await click.locator('.step-pictures img').evaluate(picture => picture.decode());
    }
    // A press shows the picture at its full size.
    await app.locator('#chat .step-pictures img').last().click();
    await app.locator('#imageViewer').waitFor();
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/steps.png'});
    assert.deepEqual(errors,[]);
    console.log('Steps say what the agent did, with diffs, results and a readable script.');
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
