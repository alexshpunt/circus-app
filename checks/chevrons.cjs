// Every chevron has one size, stands to the right of its label and at the middle of its lowercase letters.
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('./lib/browser.cjs');

// Runs in the page. The sidebar keeps its content in a shadow root.
function measure() {
  const roots = [document];
  for (const root of roots) {
    for (const el of root.querySelectorAll('*')) if (el.shadowRoot) roots.push(el.shadowRoot);
  }
  const lines = root => {
    const found = [];
    const walker = document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) if (walker.currentNode.data.trim()) found.push(walker.currentNode);
    return found;
  };
  const chevrons = roots.flatMap(root => [...root.querySelectorAll('.chevron')]).filter(el => el.checkVisibility());
  return chevrons.flatMap(el => {
    const text = lines(el.parentElement).filter(node => node.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).pop();
    if (!text) return [];
    const svg = el.querySelector('svg');
    const {width,height} = getComputedStyle(svg);
    const icon = svg.getBoundingClientRect();
    // A box of 1ex on the baseline of the label covers the height of its lowercase letters. The holder
    // keeps both in one line when the label is a bare text in a flex row.
    const holder = document.createElement('span');
    const probe = document.createElement('span');
    probe.style.cssText = 'display:inline-block;width:0;height:1ex;vertical-align:baseline';
    text.replaceWith(holder);
    holder.append(text,probe);
    const letters = probe.getBoundingClientRect();
    holder.replaceWith(text);
    const range = document.createRange();
    range.selectNodeContents(text);
    return [{
      label:text.data.trim().slice(0,40),width:parseFloat(width),height:parseFloat(height),
      offset:(icon.top+icon.bottom-letters.top-letters.bottom)/2,
      gap:icon.left-Math.min(range.getBoundingClientRect().right,text.parentElement.getBoundingClientRect().right)
    }];
  });
}

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({viewport:{width:1280,height:900}});
    const errors = [];
    page.on('pageerror',error => errors.push(error.message));
    const seen = [];
    for (const scene of ['history','review']) {
      await page.goto('about:blank');
      await page.goto(pathToFileURL('prototype.html').href+'#'+scene);
      const app = page.frameLocator('iframe:visible');
      await app.locator('#modelChip span').waitFor();
      assert.equal(await app.locator('.options .chip .chevron').count(),0,'A plate has no chevron');
      if (scene === 'history') {
        await app.locator('#chat .work-group:not([open]) > summary').first().click();
        await app.locator('#chat .work-group[open] .call:not([open]) > summary').first().click();
        await app.locator('#chat .work-group[open] .tool-section .chevron').first().waitFor();
      }
      for (const frame of page.frames()) seen.push(...await frame.evaluate(measure));
    }
    assert.ok(seen.some(c => /^(Script|Command|Output|Result)$/.test(c.label)),'an open step shows its sections');
    assert.ok(seen.length > 8,'found only '+seen.length);
    for (const c of seen) {
      assert.ok(Math.abs(c.width-5.5) < .1 && Math.abs(c.height-3.3) < .1,'another size: '+JSON.stringify(c));
      assert.ok(Math.abs(c.offset) <= .75,'not at the middle of the letters: '+JSON.stringify(c));
      assert.ok(c.gap >= 0 && c.gap <= 16,'not right after its label: '+JSON.stringify(c));
    }
    assert.deepEqual(errors,[]);
    console.log('One chevron, at the middle of the letters and right of its label: '+seen.length+' places.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
