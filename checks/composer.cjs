// Exercise both draft layouts in the standalone, synthetic prototype.
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const {openView} = require('./lib/panel.cjs');
const { chromium } = require('./lib/browser.cjs');

async function checkCutoff(app) {
  // After a change of the window the parts get their new places one after another, so the check reads all of them at once
  // and waits until they rest.
  const { plus, columns, draft, composer, reply, activity } = await app.locator('body').evaluate(async body => {
    const boxOf = element => {
      const { x, y, width, height } = element?.getBoundingClientRect() ?? {};
      return width && height ? { x, y, width, height } : null;
    };
    const read = () => {
      const find = selector => boxOf(body.querySelector(selector));
      return {
        plus: find('#attach'), draft: find('.draft-shell'), composer: find('#composer'),
        reply: find('#chat .reply'), activity: find('#activity .a-turn'),
        columns: [...body.querySelectorAll('.col')].map(boxOf).filter(Boolean)
      };
    };
    for (let before = '', same = 0; same < 6;) {
      await new Promise(requestAnimationFrame);
      const now = JSON.stringify(read());
      same = now === before ? same + 1 : 0;
      before = now;
    }
    return read();
  });
  const edge = plus.y + plus.height / 2;
  for (const box of columns) assert.ok(Math.abs(box.y + box.height - edge) < 1, 'Clip at the plus button center');
  assert.ok(Math.abs(composer.width - draft.width) < 1, 'Fill the shell with the editor and controls');
  // The browser rounds the two layouts apart by 1/64 px.
  const same = (a, b) => Math.abs(a - b) < .1;
  assert.ok(same(draft.x, reply.x), `Align the composer with the left edge of the reply: ${draft.x}, ${reply.x}`);
  if (activity) {
    assert.ok(draft.x + draft.width > activity.x + activity.width, 'Cover Activity at the cutoff');
  } else {
    assert.ok(same(draft.width, reply.width), `Match the reply width without Activity: ${draft.width}, ${reply.width}`);
  }
  const background = await app.locator('.dockwrap').evaluate(el => getComputedStyle(el).backgroundImage);
  assert.equal(background, 'none');
}

async function checkOverlayOrder(page) {
  const app = page.frameLocator('iframe:visible');
  await page.goto('about:blank');
  await page.setViewportSize({ width: 1024, height: 480 });
  await page.goto(pathToFileURL('prototype.html').href + '#history');
  const header = app.locator('#chat .work-group > summary').last();
  await header.click();
  // The opened steps scroll into view first. That movement would undo the scroll below.
  await page.waitForTimeout(500);
  const jump = app.locator('#jump');
  // Scroll the expanded header behind both controls, across the gap between them.
  await header.evaluate(el => {
    const draft = document.querySelector('.draft-shell').getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    el.closest('#chat').scrollTop += rect.top + rect.height * 2 / 3 - draft.top;
  });
  await jump.waitFor();
  const hits = await header.evaluate(el => {
    function hit(selector, offset) {
      const overlay = document.querySelector(selector);
      const rect = overlay.getBoundingClientRect();
      const y = offset < 0 ? rect.bottom + offset : rect.top + offset;
      const stack = document.elementsFromPoint(rect.left + rect.width / 2, y);
      return { overlaps: stack.includes(el), onTop: overlay.contains(stack[0]) };
    }
    return { jump: hit('#jump', -5), draft: hit('.draft-shell', 5) };
  });
  assert.deepEqual(hits, {
    jump: { overlaps: true, onTop: true },
    draft: { overlaps: true, onTop: true }
  });
  await jump.click();
  await jump.waitFor({ state: 'hidden' });
}

async function checkPrimary(page) {
  const app = page.frameLocator('iframe:visible');
  const input = app.locator('#input');
  const primary = app.locator('#send');
  const expectAction = async label => {
    assert.equal(await primary.getAttribute('aria-label'), label);
    assert.ok(await primary.isEnabled());
  };
  await page.goto(pathToFileURL('prototype.html').href + '#history');
  await input.waitFor();
  const focusRing = () => app.locator('.draft-shell').evaluate(el =>
    getComputedStyle(el, '::after').outlineStyle);
  assert.equal(await focusRing(), 'none');
  assert.deepEqual(await app.locator('.extension-error').allInnerTexts(), [], 'All extensions work');
  await app.locator('#actToggle').focus();
  await page.keyboard.press('Tab');
  assert.equal(await focusRing(), 'solid', 'Tab went to ' + await app.locator(':focus').evaluate(el => el.outerHTML.slice(0, 200)));
  await input.click();
  assert.equal(await focusRing(), 'none');
  await expectAction('Voice conversation');
  await primary.click();
  await app.getByRole('button', { name: 'End the conversation' }).waitFor();
  await page.keyboard.press('Escape');
  await input.waitFor();
  await app.locator('#file').setInputFiles({
    name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('Sample')
  });
  await expectAction('Send (Enter)');
  await app.getByRole('button', { name: 'Remove note.txt' }).click();
  await expectAction('Voice conversation');
  await input.fill('Check the draft');
  await expectAction('Send (Enter)');
  await primary.click();
  await expectAction('Stop (Esc)');
  // The filled button is the plate of its icon: a drawing of the color set would bring a second one.
  assert.equal(await primary.locator('svg :is(circle,linearGradient)').count(), 0, 'Stop is a plain icon');
  await input.fill('One more thing');
  assert.match(await primary.getAttribute('aria-label'), /^(Steer|Follow-up)/);
  await input.fill('');
  await expectAction('Stop (Esc)');
  await primary.click();
  await expectAction('Voice conversation');

  // Load a paused failure so retry and cancellation do not race the clock.
  await page.locator('#scene').selectOption('fail');
  await app.locator('#retryLaunch').waitFor();
  assert.ok(await primary.isDisabled());
  await app.locator('#retryLaunch').click();
  await expectAction('Stop (Esc)');
  await primary.click();
  assert.ok(await input.inputValue(), 'Cancel restores the launch draft');
  await expectAction('Send (Enter)');
}

async function checkComposer(page) {
  const app = page.frameLocator('iframe:visible');
  const input = app.locator('#input');
  const editor = app.locator('.ProseMirror');
  const side = app.locator('#sideDraft');
  const chat = app.locator('#chat');
  const activity = app.locator('#activity');
  await page.goto(pathToFileURL('prototype.html').href + '#history');
  await chat.locator('.turn').first().waitFor();

  await input.fill('First line');
  assert.equal(await side.isVisible(), false);
  const field = await input.boundingBox();
  for (const id of ['attach', 'dictate', 'send']) {
    const button = await app.locator('#' + id).boundingBox();
    assert.ok(Math.abs(button.y + button.height / 2 - field.y - field.height / 2) < 1);
  }
  await checkCutoff(app);
  await page.setViewportSize({ width: 490, height: 720 });
  await checkCutoff(app);
  await page.setViewportSize({ width: 1280, height: 720 });
  await input.press('Shift+Enter');
  await side.waitFor();
  // A draft of several lines has the buttons in one row below the text.
  const middles = await app.locator('#attach,#dictate,#send').evaluateAll(buttons => buttons.map(el => {
    const {top,height} = el.getBoundingClientRect();
    return top + height / 2;
  }));
  assert.equal(middles.length,3);
  assert.ok(Math.max(...middles) - Math.min(...middles) < 1,'the buttons below the draft are not in one row');
  await editor.pressSequentially('Second line');
  await editor.press('Shift+ArrowLeft');
  await openView(app,'History');
  await activity.waitFor();
  await checkCutoff(app);
  await side.click();
  assert.equal(await activity.isVisible(), false);
  assert.equal(await editor.evaluate(() => getSelection().toString()), 'e');
  const left = await chat.boundingBox();
  const right = await app.locator('.dockwrap').boundingBox();
  assert.ok(left.x + left.width <= right.x);
  assert.equal(left.height, right.height);
  assert.equal(await chat.evaluate(el => getComputedStyle(el).paddingBottom), '0px');

  await editor.press('Escape');
  assert.equal(await side.getAttribute('aria-expanded'), 'false');
  assert.equal(await editor.innerText(), 'First line\n\nSecond line');
  await editor.press('Control+a');
  await editor.press('Backspace');
  await input.fill('A long draft with a soft wrap. '.repeat(180));
  await editor.press('Control+End');
  await editor.pressSequentially('Last word.');
  await side.click();
  const visible = await editor.evaluate(el => {
    const bounds = el.parentElement.getBoundingClientRect();
    const caret = getSelection().getRangeAt(0).getBoundingClientRect();
    return caret.top >= bounds.top && caret.bottom <= bounds.bottom;
  });
  assert.ok(visible, 'The caret should remain visible after reflow');
  await editor.press('Enter');
  await input.waitFor();
  assert.equal(await input.inputValue(), '');
  assert.equal(await activity.isVisible(), false);
  assert.ok((await chat.innerText()).includes('Last word.'));
  assert.ok((await input.boundingBox()).y > left.y + left.height / 2);

  const jump = app.locator('#jump');
  await chat.hover();
  await page.mouse.wheel(0, -350);
  await jump.waitFor();
  await checkCutoff(app);
  const shadow = el => getComputedStyle(el).boxShadow;
  const draftShadow = await app.locator('.draft-shell').evaluate(shadow);
  assert.notEqual(draftShadow, 'none');
  assert.equal(await jump.evaluate(shadow), draftShadow);
  await jump.click();
  await jump.waitFor({ state: 'hidden' });
  assert.ok(await chat.evaluate(el => el.scrollHeight - el.scrollTop - el.clientHeight < 1.5));
  await checkCutoff(app);
}

// A draft of one line has its files on the shelf. With the second line they stand in the text, and nothing is lost.
async function checkAttachments(page) {
  const app = page.frameLocator('iframe:visible'),at = selector => app.locator(selector);
  const input = at('#input'),editor = at('.ProseMirror'),shelf = at('#shelf');
  const pictures = editor.locator('img:not(.ProseMirror-separator)'),tiles = shelf.locator('.thumbnail');
  await page.goto('about:blank');
  await page.goto(pathToFileURL('prototype.html').href + '#history');
  await input.waitFor();
  const picture = await page.evaluate(() => {
    const canvas = Object.assign(document.createElement('canvas'),{width:400,height:300});
    canvas.getContext('2d').fillRect(0,0,400,300);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  const add = (...names) => at('#file').setInputFiles(names.map(name => ({name,mimeType:'image/png',buffer:Buffer.from(picture,'base64')})));
  const blocks = () => editor.evaluate(el => [...el.children].map(block => {
    const names = [...block.querySelectorAll('img:not(.ProseMirror-separator)')].map(image => image.alt).join(' ');
    return [names,block.innerText.trim()].filter(Boolean).join(' ');
  }));

  await add('one.png','two.png');
  await tiles.nth(1).waitFor();
  await input.pressSequentially('First');
  assert.equal(await tiles.count(),2,'one line keeps the shelf');
  await input.press('Shift+Enter');
  await editor.pressSequentially('Second');
  assert.equal(await shelf.isVisible(),false,'the shelf goes away');
  assert.deepEqual(await blocks(),['one.png two.png','First','Second'],'the caret stays in its place');
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/draft-attachments.png'});
  assert.ok((await pictures.first().boundingBox()).height <= 64,'a picture in the low field is as small as on the shelf');

  // The cross takes one file out, and the last one takes its empty paragraph with it. Undo brings each back.
  const both = await blocks(),remove = async name => {
    await editor.getByAltText(name).hover();
    await editor.getByRole('button',{name:'Remove ' + name}).click();
  };
  await remove('one.png');
  assert.deepEqual(await blocks(),['two.png','First','Second']);
  await remove('two.png');
  assert.deepEqual(await blocks(),['First','Second']);
  await editor.press('Control+z');
  await editor.press('Control+z');
  assert.deepEqual(await blocks(),both);
  await pictures.first().hover();
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/draft-cross.png'});

  // Undo takes the words back and never a file.
  for (let i = 0; i < 4; i++) await editor.press('Control+z');
  assert.equal(await pictures.count(),2);

  // A new file goes to the caret.
  await editor.press('Control+End');
  await add('three.png');
  await pictures.nth(2).waitFor();
  assert.equal(await shelf.isVisible(),false);
  assert.match((await blocks()).at(-1),/three\.png/);

  // An empty draft starts with the shelf again, and Undo brings the files back.
  const full = await blocks();
  // The editor joins changes within half a second into one step of Undo.
  await page.waitForTimeout(700);
  await editor.press('Control+a');
  await editor.press('Backspace');
  await input.waitFor();
  await input.press('Control+z');
  await editor.waitFor();
  assert.deepEqual(await blocks(),full);
  await editor.press('Control+a');
  await editor.press('Backspace');
  await input.waitFor();
  await add('four.png');
  await tiles.first().waitFor();
  assert.equal(await tiles.count(),1);
  await shelf.getByRole('button',{name:'Remove four.png'}).click();
  await input.fill('A long line without a break. '.repeat(12));
  await editor.waitFor();
  await editor.press('Control+a');
  await editor.press('Backspace');
  await input.waitFor();

  // The message has the files before the text, as the draft showed them.
  await add('five.png');
  await tiles.first().waitFor();
  await input.pressSequentially('Top');
  await input.press('Shift+Enter');
  await editor.pressSequentially('Bottom');
  await editor.press('Enter');
  await input.waitFor();
  const bubble = at('#chat .bubble').last();
  await bubble.getByText('Bottom').waitFor();
  assert.equal(await bubble.locator('img').count(),1);
  assert.ok((await bubble.locator('img').boundingBox()).y < (await bubble.getByText('Top').boundingBox()).y);
}

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await checkPrimary(page);
    await page.goto('about:blank');
    await checkComposer(page);
    await checkOverlayOrder(page);
    await checkAttachments(page);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
