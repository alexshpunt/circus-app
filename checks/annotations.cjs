// Exercise a saved conversation and the isolated photo walk using the review clock.
const { chromium } = require('./lib/browser.cjs');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');

async function select(page, reply, phrase) {
  const box = await reply.evaluate((root, phrase) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const i = node.data.indexOf(phrase);
      if (i < 0) continue;
      const r = new Range();
      r.setStart(node, i);
      r.setEnd(node, i + phrase.length);
      return r.getBoundingClientRect().toJSON();
    }
    throw new Error('Missing fixture passage: ' + phrase);
  }, phrase);
  const frame = await page.locator('iframe:visible').boundingBox();
  const x = frame.x + box.left, y = frame.y + box.top + box.height / 2;
  await page.mouse.move(x + 1, y);
  await page.mouse.down();
  await page.mouse.move(x + box.width - 1, y, { steps: 10 });
  await page.mouse.up();
}

async function check(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(5000);
  await page.goto(pathToFileURL(process.argv[2] || 'prototype.html').href);
  const app = page.frameLocator('iframe:visible');
  const at = selector => app.locator(selector);
  const key = name => page.keyboard.press(name);
  const reply = at('.reply .response').first();
  const tags = at('.quote-tag');
  const popup = at('.feedback-popup');
  const input = at('#input');
  const editor = at('.ProseMirror');
  const press = action => popup.locator('[data-act="' + action + '"]').click();
  // ProseMirror puts the caret back for a moment after it gets the focus or a new text. No user is that fast, so Home
  // repeats until it has its effect. After that each key moves the caret.
  const caretAt = () => at('#input:visible,.ProseMirror:visible').evaluate(async field => {
    for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
    return field.selectionStart ?? getSelection().anchorOffset;
  });
  async function caretTo(offset) {
    for (let tries = 0; tries < 50; tries++) {
      await key('Home');
      if (await caretAt() === 0) break;
    }
    for (let i = 1; i <= offset; i++) {
      await key('ArrowRight');
      assert.equal(await caretAt(), i, 'The caret moves with the key');
    }
  }
  const scene = page.locator('#scene');
  await input.waitFor();
  await page.evaluate(() => runner.openRecent(runner.list().find(s => s.title === 'Short session').id));
  await reply.waitFor();
  const context = await reply.locator('p').first().textContent();
  const quote = editor.locator('blockquote');
  await select(page, reply, 'Press');
  await press('quote');
  // A DOM caret outside the quote did not guarantee where the browser typed.
  await page.keyboard.type('Really?');
  assert.equal(await editor.locator(':scope > p').textContent(), 'Really?');
  assert.equal(await quote.textContent(), context);
  assert.deepEqual(await quote.locator('strong').allTextContents(), ['Press']);
  assert.equal(await quote.evaluate(el => el.isContentEditable), false);
  await key('Home');
  await key('Backspace');
  assert.equal(await editor.textContent(), 'Really?');
  await key('Control+z');
  assert.equal(await quote.textContent(), context);
  await quote.click();
  await key('Delete');
  assert.equal(await editor.textContent(), 'Really?');
  await key('Control+z');
  assert.equal(await quote.evaluate(el => el.isContentEditable), false);
  await key('Control+a');
  await key('Backspace');
  await input.waitFor();
  await select(page, reply, 'Press');
  await press('quote');
  await key('Backspace');
  assert.equal(await input.inputValue(), '');
  await key('Control+z');
  assert.equal(await quote.evaluate(el => el.isContentEditable), false);
  await key('Backspace');
  await input.waitFor();
  for (const side of [false, true]) {
    if (side) await at('#sideDraft').click();
    await at('#input:visible,.ProseMirror:visible').fill('left right');
    await caretTo(5);
    await select(page, reply, 'Press');
    await popup.waitFor();
    if (side) await press('quote');
    else { await key('Tab'); await key('Enter'); }
    await editor.locator('blockquote').waitFor();
    assert.deepEqual(await editor.evaluate(el => [...el.children].map(c => c.textContent)),
      ['left ', context, '', 'right']);
    assert.ok(await editor.evaluate(el => getSelection().anchorNode === el.children[2]));
    assert.equal(await tags.count(), 0);
    await key('Control+z');
    assert.equal(await editor.textContent(), 'left right');
    if (side) await at('#sideDraft').click();
  }

  await select(page, reply, 'Activity');
  await press('comment');
  const field = popup.locator('textarea');
  const height = () => field.evaluate(el => el.offsetHeight);
  const twoLines = await height();
  await field.fill('Line\n'.repeat(9));
  assert.ok(await height() > twoLines * 3, 'The field grows with the comment');
  assert.ok(await field.evaluate(el => el.scrollHeight <= el.clientHeight));
  await field.fill('Line\n'.repeat(90));
  const tall = await popup.evaluate(el => ({top: el.getBoundingClientRect().top, bottom: innerHeight - el.getBoundingClientRect().bottom,
    save: el.querySelector('[data-act=save]').getBoundingClientRect().bottom <= innerHeight, scroll: el.scrollHeight > el.clientHeight}));
  assert.ok(tall.top >= 5 && tall.bottom >= 5 && tall.save && !tall.scroll, JSON.stringify(tall));
  await field.fill('More detail');
  assert.equal(await height(), twoLines);
  const previous = await at('html').evaluate(root => {
    const style = root.dataset.style;
    root.dataset.style = 'Minimal';
    return style;
  });
  const thumb = popup.locator('[data-act="👍"] .reaction-icon');
  assert.equal(await thumb.locator('img').isVisible(), false);
  assert.match(await thumb.evaluate(el => getComputedStyle(el, '::before').fontFamily), /Noto Emoji/);
  await press('👍');
  await key('Enter');
  await tags.waitFor();
  assert.match(await tags.evaluate(el => getComputedStyle(el, '::before').fontFamily), /Noto Emoji/);
  await at('html').evaluate((root, style) => { root.dataset.style = style; }, previous);
  // Mark an earlier word second: reply order follows the user, not the source.
  await select(page, reply, 'again');
  await press('👎');
  await page.locator('#play').click();
  await at('#send').click();
  await at('[data-click=cancel]').waitFor();
  await at('[data-click=toggle]').click();
  await at('.annotations .jump-note').first().click();
  assert.equal(await popup.isVisible(), false);
  await at('[data-click=cancel]').click();
  assert.equal(await at('.turn').count(), 1);
  await page.locator('#tools').selectOption('feedbackFail');
  await key('Enter');
  await at('[data-click=cancel]').waitFor();
  await page.locator('#next').click();
  await at('[data-click=retry]').waitFor();
  assert.equal(await editor.textContent(), 'left right');
  await at('.annotations .jump-note').last().click();
  assert.equal(await popup.isVisible(), false);
  await at('[data-click=retry]').click();
  // Advance past both the simulation toast and the retry.
  await page.evaluate(() => api().clock.step(1000));
  const sent = at('.turn > .u-wrap .bubble').last();
  await sent.locator('blockquote').first().waitFor();
  const markdown = await sent.evaluate(el => el.closest('.turn').turn.user);
  assert.equal(markdown, [
    'left right',
    '> ' + context.replace('Activity', '**Activity**'),
    '👍 More detail',
    '> ' + context.replace('again', '**again**'),
    '👎'
  ].join('\n\n'));
  assert.deepEqual(await sent.locator('blockquote + p').allTextContents(), ['👍 More detail', '👎']);
  await tags.first().click();
  await popup.locator('.sent-body').waitFor();
  assert.equal(await popup.locator('textarea').count(), 0);
  await key('Escape');

  await scene.selectOption('annotations');
  await tags.nth(8).waitFor({ state: 'attached' });
  assert.equal(await tags.count(), 9);
  await select(page, reply, 'sunrise');
  const size = () => popup.boundingBox();
  const before = await size();
  await press('more');
  assert.deepEqual(await size(), before, 'The list opens over the popup and does not move it');
  await press('🔥');
  await at('[data-click=toggle]').click();
  const list = at('.feedback-list');
  const last = at('.annotations .jump-note').last();
  await last.scrollIntoViewIfNeeded();
  const scroll = await list.evaluate(el => el.scrollTop);
  await last.click();
  assert.equal(await popup.isVisible(), false);
  assert.equal(await at('[data-click=toggle]').getAttribute('aria-expanded'), 'true');
  assert.equal(await list.evaluate(el => el.scrollTop), scroll);
  assert.match(await at('.quote-tag:focus').getAttribute('aria-label'), /sunrise/);
  await key('Enter');
  // The reaction from the list is pushed in, next to the button of the list, which is the last one.
  assert.deepEqual(await popup.locator('.group .tool').evaluateAll(nodes => nodes.slice(-2).map(n =>
    [n.dataset.act, n.getAttribute('aria-pressed'), n.getAttribute('aria-expanded')])), [['🔥', 'true', null], ['more', null, 'false']]);
  await popup.locator('textarea').fill('Earlier?');
  await key('Enter');
  assert.equal(await at('#send').getAttribute('data-action'), 'send', 'Feedback alone enables Send');
  await at('#send').click();
  await sent.locator('blockquote').first().waitFor();
  const quotes = sent.locator('blockquote');
  assert.equal(await quotes.count(), 10);
  assert.equal(await sent.locator('blockquote + p').count(), 10);
  assert.deepEqual(await quotes.first().locator('strong').allTextContents(), ['delivery bikes']);
  assert.deepEqual(await quotes.nth(1).locator('strong').allTextContents(), ['ten minutes']);
  assert.deepEqual(await quotes.last().locator('strong').allTextContents(), ['sunrise']);
  assert.equal(await sent.locator('blockquote + p').last().textContent(), '🔥 Earlier?');
  assert.doesNotMatch(await sent.innerText(), /07:10/);
  // Ctrl+Enter and Send give only this annotation to the agent. The draft and the other annotations stay.
  await page.locator('#replay').click();
  await at('.annotations').waitFor();
  await at('#input').fill('My draft');
  const waiting = await at('.annotations').innerText();
  await select(page, reply, 'sunrise');
  await press('comment');
  assert.ok(await popup.locator('[data-act=send]').isDisabled(), 'Nothing to send yet');
  await field.fill('This one now');
  await page.context().setOffline(true);
  await key('Control+Enter');
  await popup.getByText('No connection. Comment not sent.').waitFor();
  assert.equal(await at('.turn').count(), 1);
  assert.equal(await field.inputValue(), 'This one now');
  await page.context().setOffline(false);
  await key('Control+Enter');
  await sent.getByText('This one now').waitFor();
  assert.equal(await popup.isVisible(), false);
  assert.equal(await sent.locator('blockquote').count(), 1);
  assert.equal(await at('#input').inputValue(), 'My draft');
  assert.equal(await at('.annotations').innerText(), waiting);
  // A saved annotation can go alone too, and leaves the list.
  await tags.and(at(':not(.sent)')).first().click();
  await press('send');
  await page.locator('#next').click();
  await at('.annotations').filter({ hasNotText: waiting }).waitFor();
  assert.equal(await tags.and(at('.sent')).count(), 2);
  await page.locator('#replay').click();
  await at('.annotations').waitFor();
  assert.equal(await tags.count(), 9);
  assert.equal(await at('.turn').count(), 1);
  assert.deepEqual(errors, []);
}

(async () => {
  const browser = await chromium.launch();
  try {
    await check(await browser.newPage({ viewport: { width: 1100, height: 800 } }));
    console.log('Quote, undo, feedback recovery, history and ordered quote–reply pairs passed.');
  } finally {
    await browser.close();
  }
})();
