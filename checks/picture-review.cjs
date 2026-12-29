// Draw and comment on a picture in Review, take it back and send it.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {openFile} = require('./lib/panel.cjs');

async function check(page, shot, narrow) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(4000);
  await page.goto(pathToFileURL('prototype.html').href + '#review');
  const app = page.frameLocator('iframe:visible');
  const at = selector => app.locator(selector);
  const key = name => page.keyboard.press(name);
  await at('#docFiles').waitFor();
  await at('#main').evaluate(() => window.demo.clock.control(true, 1));
  if (narrow) {
    await openFile(app,'Mobile.png');
  } else await at('#chat a[href="#pricing-png"]').click();
  const photo = at('.picture-frame img'), pins = at('.picture-pin'), lines = at('.picture-frame .hit');
  const input = at('.review-thread textarea'), drafts = at('.annotations header button');
  await photo.waitFor();
  assert.ok(!await at('.inspect').isVisible());
  // Other files have no tools for drawing.
  if (!narrow) {
    const other = name => openFile(app,name);
    assert.ok(await at('.picture-bar').isVisible());
    await other('Pricing.html');
    await at('.pricing').first().waitFor();
    assert.ok(!await at('.picture-bar').isVisible());
    assert.ok(!await at('.picture-steps').isVisible());
    await other('Mobile.png');
    // The tools are a second row below the file, in every width.
    const rows = width => at('#docFiles').evaluate((el, width) => {
      el.style.width = width;
      const head = el.querySelector('.review-head');
      return [Math.round(head.offsetHeight / 43), head.scrollWidth > head.clientWidth];
    }, width);
    assert.deepEqual(await rows('900px'), [2, false]);
    assert.deepEqual(await rows('420px'), [2, false]);
    await rows('');
  }
  // Fractions of the picture as window coordinates.
  const place = async (x, y) => {
    const box = await photo.boundingBox();
    return [box.x + x * box.width, box.y + y * box.height];
  };
  const drag = async (from, to, steps = 8) => {
    await page.mouse.move(...await place(...from));
    await page.mouse.down();
    await page.mouse.move(...await place(...to), {steps});
    await page.mouse.up();
  };
  // A drawing by hand: places with straight pieces between them and a small shake.
  const sketch = async (places, shake = .003) => {
    const box = await photo.boundingBox(), move = (x, y) => page.mouse.move(box.x + x * box.width, box.y + y * box.height);
    await move(...places[0]);
    await page.mouse.down();
    let n = 0;
    for (const [i, [x, y]] of places.slice(1).entries()) {
      const [u, v] = places[i];
      for (let k = 1; k <= 8; k++) {
        const off = shake * Math.sin(++n * 1.7);
        await move(u + (x - u) * k / 8 + off, v + (y - v) * k / 8 - off / 2);
      }
    }
    await page.mouse.up();
  };
  const click = async (x, y) => page.mouse.click(...await place(x, y));
  // A click opens the small menu. Its Comment button opens the field.
  const write = async text => {
    await at('.review-thread [data-act=comment]').click();
    await input.fill(text);
  };
  // The sharp corner of a comment.
  const tip = async pin => {
    const box = await pin.boundingBox(), frame = await photo.boundingBox();
    return [(box.x - frame.x) / frame.width, (box.y + box.height - frame.y) / frame.height];
  };
  const near = (a, b) => a.forEach((n, i) => assert.ok(Math.abs(n - b[i]) < .01, a + ' is not ' + b));

  // A click opens the small menu. A click outside only closes it.
  await click(.7, .1);
  await at('.review-thread').waitFor();
  assert.ok(!await input.isVisible());
  await click(.5, .75);
  assert.equal(await pins.count(), 0);
  await click(.8, .27);
  await write('The label is cut.');
  await key('Enter');
  assert.equal(await pins.count(), 1);
  if (narrow) {
    // The panel stays open for the next comment.
    await click(.96, .67);
    await write('The price touches the edge.');
    await key('Enter');
    await drag([.15, .83], [.85, .83]);
    assert.equal(await pins.filter({visible:true}).count(), 2);
    assert.equal(await lines.count(), 1);
    await shot('drawn');
    return assert.deepEqual(errors, []);
  }
  assert.match(await drafts.innerText(), /1 annotation/);

  // A drag draws, also from the end of another line. All lines are one annotation.
  await drag([.15, .83], [.85, .83]);
  await at('[data-ink=blue]').click();
  await drag([.85, .83], [.75, .78]);
  assert.equal(await lines.count(), 2);
  assert.match(await drafts.innerText(), /2 annotations/);
  await shot('drawn');

  // A comment moves with the pointer and with the arrows. Undo and redo cover every step.
  await drag([.83, .25], [.63, .48]);
  near(await tip(pins.first()), [.6, .5]);
  await pins.first().press('ArrowRight');
  near(await tip(pins.first()), [.61, .5]);
  await key('Control+z');
  near(await tip(pins.first()), [.6, .5]);
  await at('.review-page:visible').focus();
  await key('Control+z');
  near(await tip(pins.first()), [.8, .27]);
  await key('Control+z');
  assert.equal(await lines.count(), 1);
  await key('Control+z');
  await key('Control+z');
  assert.equal(await pins.count(), 0);
  assert.ok(!await drafts.isVisible());
  for (const redo of ['Control+y', 'Control+Shift+z', 'Control+y', 'Control+y']) await key(redo);
  near(await tip(pins.first()), [.6, .5]);
  assert.equal(await lines.count(), 2);
  await pins.first().click();
  assert.equal(await input.inputValue(), 'The label is cut.');
  await key('Escape');

  // A click selects a line. Then it moves, changes its color or goes away.
  await click(.4, .83);
  await shot('selected');
  const path = () => lines.first().getAttribute('d');
  const before = await path();
  await drag([.4, .83], [.4, .7]);
  assert.notEqual(await path(), before);
  await key('Control+z');
  assert.equal(await path(), before);
  await click(.4, .83);
  await at('.review-page:visible .remove-line').click();
  assert.equal(await lines.count(), 1);
  await key('Control+z');
  assert.equal(await lines.count(), 2);

  // A clear shape becomes clean at once. Undo returns the drawing by hand, then removes it.
  const last = () => lines.last().getAttribute('d'), count = await lines.count();
  const round = (x, y, rx, ry, end = 1) => Array.from({length:17}, (_, i) => {
    const a = i / 16 * end * 2 * Math.PI - 1.5;
    return [x + rx * Math.cos(a), y + ry * Math.sin(a)];
  });
  const shapes = {
    line: [[[.1, .2], [.6, .205]], /^M[\d. ]+L[\d. ]+$/],
    box: [[[.06, .46], [.93, .45], [.94, .67], [.05, .68], [.055, .47]], /^M[\d. ]+(L[\d. ]+){3}Z$/],
    'wide box': [[[.06, .6], [.93, .59], [.94, .65], [.05, .655], [.055, .61]], /^M[\d. ]+(L[\d. ]+){3}Z$/],
    oval: [round(.8, .35, .16, .05, 1.04), /^M[\d. ]+(A[\d. ]+){2}Z$/],
    'big oval': [round(.5, .5, .4, .14, .97), /^M[\d. ]+(A[\d. ]+){2}Z$/],
    'flat oval': [round(.72, .26, .24, .035), /^M[\d. ]+(A[\d. ]+){2}Z$/],
    arrow: [[[.2, .95], [.55, .87], [.48, .865], [.55, .87], [.51, .905]], /^M[\d. ]+L[\d. ]+M[\d. ]+L[\d. ]+L[\d. ]+$/],
    // An arrow whose head goes from side to side without a second visit to the tip.
    'closed arrow': [[[.2, .95], [.55, .87], [.48, .865], [.51, .905], [.55, .87]], /^M[\d. ]+L[\d. ]+M[\d. ]+L[\d. ]+L[\d. ]+$/],
  };
  for (const [name, [places, form]] of Object.entries(shapes)) {
    await sketch(places);
    assert.match(await last(), form, name);
    await key('Control+z');
    assert.match(await last(), /Q/, name + ' by hand');
    await key('Control+z');
    assert.equal(await lines.count(), count, name);
  }
  // The shapes of the bar go from corner to corner in any direction. The outline of a new one can change at once.
  await page.keyboard.press('Escape');
  await at('[data-tool=box]').click();
  await drag([.9, .68], [.1, .46]);
  assert.match(await last(), shapes.box[1]);
  assert.ok(await at('.review-thread').isVisible());
  const outline = () => lines.last().evaluate(el => ['stroke', 'stroke-width', 'stroke-dasharray'].map(name => el.previousElementSibling.getAttribute(name)));
  const [color, thin, solid] = await outline();
  assert.equal(solid, 'none');
  await at('[data-ink=green]').click();
  // Any color from the rainbow. All that happens while the picker is open is one step for Undo.
  await at('[data-choice=ink]').click();
  const field = await at('.picture-bar .color-field').boundingBox();
  await page.mouse.move(field.x + 20, field.y + 20);
  await page.mouse.down();
  await page.mouse.move(field.x + 120, field.y + 30, {steps:5});
  await page.mouse.up();
  await at('.picture-bar .color-value').fill('#8a3ffc');
  await shot('rainbow');
  assert.equal((await outline())[0], '#8a3ffc');
  await key('Escape');
  await at('.review-page:visible').focus();
  await key('Control+z');
  assert.equal((await outline())[0], '#2b9a48');
  await key('Control+y');
  assert.equal((await outline())[0], '#8a3ffc');
  await click(.5, .46);
  await at('[data-choice=width]').click();
  await at('[data-width=thick]').click();
  assert.ok(!await at('.line-menu').first().isVisible());
  await at('[data-choice=dash]').click();
  await shot('outline');
  // The words are inside the menu.
  assert.ok(await at('.line-menu').last().evaluate(el => el.scrollWidth <= el.clientWidth));
  await at('[data-dash=dashed]').click();
  const [color2, thick, dashed] = await outline();
  assert.notEqual(color2, color);
  assert.ok(+thick > +thin);
  assert.match(dashed, /^[\d.]+ [\d.]+$/);
  // Escape closes the menu and keeps the drawing selected.
  await at('[data-choice=dash]').click();
  await key('Escape');
  assert.ok(!await at('.line-menu').last().isVisible());
  assert.ok(await at('.review-page:visible .remove-line').isVisible());
  await at('.review-page:visible').focus();
  for (let i = 0; i < 5; i++) await key('Control+z');
  assert.equal(await lines.count(), count);
  for (const [name, letter] of [['arrow', 'a'], ['oval', 'o']]) {
    await key(letter);
    await drag([.2, .5], [.6, .6]);
    assert.match(await last(), shapes[name][1]);
    // The arrow points at the place of the press.
    const [tail, head] = (await last()).match(/[\d.]+/g).filter((_, i) => !(i % 2)).map(Number);
    if (name === 'arrow') assert.ok(tail > head + 100, tail + ' to ' + head);
    await key('Control+z');
  }
  // A drawing can start outside, where it is easier to aim. The picture grows for it. A click there only closes.
  await key('r');
  const photoBox = await photo.boundingBox(), hidden = () => at('.review-page:visible .grown').isHidden();
  assert.ok(await hidden());
  await drag([-.04, -.02], [1.03, .2]);
  assert.match(await last(), /^M-[\d.]+ -[\d.]+L/);
  assert.deepEqual(await photo.boundingBox(), photoBox);
  const grown = await at('.review-page:visible .grown').boundingBox();
  assert.ok(grown.x < photoBox.x - 8 && grown.y < photoBox.y - 8 && grown.width > photoBox.width * 1.07);
  assert.equal(await at('.review-page:visible').evaluate(el => el.scrollWidth - el.clientWidth), 0);
  await shot('outside');
  const pinCount = await pins.filter({visible:true}).count();
  for (let i = 0; i < 2; i++) await click(-.04, .5);
  assert.ok(!await input.isVisible());
  assert.equal(await pins.filter({visible:true}).count(), pinCount);
  await key('Control+z');
  assert.ok(await hidden());
  assert.equal(await lines.count(), count);
  await key('p');
  await at('[data-ink=blue]').click();
  for (const [kind, name] of [['width', 'medium'], ['dash', 'solid']]) {
    await at(`[data-choice=${kind}]`).click();
    await at(`.line-menu [data-${kind}=${name}]`).click();
  }
  await at('.review-page:visible').focus();
  // What is not clear stays as it is: a tick, a wave, a letter, a triangle, an open curve, a scribble.
  const hand = {
    tick: [[.3, .5], [.36, .54], [.55, .42]],
    wave: [[.1, .5], [.2, .47], [.3, .52], [.4, .47], [.5, .52], [.6, .48]],
    letter: round(.5, .5, .012, .007),
    triangle: [[.5, .3], [.8, .5], [.2, .5], [.5, .3]],
    curve: round(.5, .5, .3, .15, .6),
    scribble: [[.2, .5], [.6, .51], [.2, .53], [.6, .54], [.2, .56], [.6, .57], [.22, .5]],
  };
  for (const [name, places] of Object.entries(hand)) {
    await sketch(places, .001);
    assert.match(await last(), /Q/, name);
    await key('Control+z');
    assert.equal(await lines.count(), count, name);
  }
  // A tick on the end of a line makes it an arrow. Undo returns the two drawings.
  await sketch([[.2, .95], [.55, .87]]);
  await sketch([[.47, .865], [.553, .868], [.51, .91]]);
  assert.equal(await lines.count(), count + 1);
  assert.match(await last(), shapes.arrow[1]);
  await key('Control+z');
  assert.equal(await lines.count(), count + 2);
  await key('Control+y');
  await sketch(shapes.box[0].map(([x, y]) => [x, y - .14]));
  // Its menu is over the place of the next drawing.
  await key('Escape');
  await sketch(shapes['flat oval'][0]);

  // The menu of selected text comes with a new drawing. A comment gives it a number and its own place in the message.
  const menu = at('.review-thread'), count2 = await lines.count();
  assert.ok(await menu.isVisible());
  assert.ok(!await input.isVisible());
  assert.equal(await pins.filter({visible:true}).count(), 1);
  await shot('menu');
  await menu.locator('[data-act=comment]').click();
  await input.fill('Cut off.');
  await key('Enter');
  assert.equal(await pins.filter({visible:true}).count(), 2);
  assert.equal(await lines.count(), count2);
  // Undo takes the comment away and leaves the oval, redo returns it.
  await key('Control+z');
  assert.equal(await pins.filter({visible:true}).count(), 1);
  assert.equal(await lines.count(), count2);
  await key('Control+y');
  assert.equal(await pins.filter({visible:true}).count(), 2);
  // A click on the oval opens the comment for editing. The comment moves with its oval.
  const bottom = [.72, .295];
  await click(...bottom);
  assert.equal(await input.inputValue(), 'Cut off.');
  await input.fill('The label is cut off.');
  await shot('shape-comment');
  await key('Enter');
  const place1 = await tip(pins.last());
  await drag(bottom, [.72, .315]);
  near(await tip(pins.last()), [place1[0], place1[1] + .02]);
  await key('Control+z');
  near(await tip(pins.last()), place1);
  // Without the comment the oval stays. Delete takes both.
  await click(...bottom);
  await menu.getByText('Remove', {exact:true}).click();
  assert.equal(await lines.count(), count2);
  assert.equal(await pins.filter({visible:true}).count(), 1);
  await key('Control+z');
  assert.equal(await pins.filter({visible:true}).count(), 2);
  await click(...bottom);
  await key('Escape');
  await key('Delete');
  assert.equal(await lines.count(), count2 - 1);
  assert.equal(await pins.filter({visible:true}).count(), 1);
  await key('Control+z');
  // A reaction works as on text.
  await click(.06, .4);
  await menu.locator('[data-act="👍"]').click();
  await at('.picture-pin[data-emoji="👍"]').first().waitFor();
  assert.equal(await pins.filter({visible:true}).count(), 3);
  await shot('reaction');
  await key('Control+z');
  await shot('shapes');

  // The agent gets the marked picture once, then the comments. What was sent stays and cannot change.
  await click(.9, .67);
  await write('The price touches the edge.');
  await shot('comment');
  await key('Enter');
  await at('[data-tool=arrow]').click();
  await at('[data-choice=dash]').click();
  await at('[data-dash=dashed]').click();
  await drag([-.04, .97], [.12, .93]);
  await at('#composer .ProseMirror:visible, #input:visible').click();
  await key('Enter');
  await at('#main').evaluate(() => window.demo.clock.step(1000));
  const sent = at('#chat .u-wrap .bubble').last();
  assert.equal(await sent.locator('img').count(), 1);
  assert.match(await sent.innerText(), /2 lines, 2 arrows, 1 box\n/);
  assert.match(await sent.innerText(), /Oval, x \d+–\d+, y \d+–\d+\s+The label is cut off\./);
  assert.match(await sent.innerText(), /The label is cut\.[^]*The price touches the edge\./);
  // The picture for the agent is wider than the file, because one arrow starts outside.
  const wide = await sent.locator('img').evaluate(async img => {await img.decode(); return img.naturalWidth});
  assert.ok(wide > 430 && wide < 470, 'width ' + wide);
  await shot('sent');
  assert.equal(await at('.picture-pin.sent').count(), 3);
  assert.equal(await lines.count(), 0);
  assert.ok(await at('[data-step=undo]').isDisabled());
  assert.deepEqual(errors, []);
}

(async () => {
  const browser = await chromium.launch({ignoreDefaultArgs:['--hide-scrollbars']});
  try {
    for (const width of [1370, 640]) {
      const page = await browser.newPage({viewport:{width,height:860}});
      const shot = name => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/${name}-${width}.png`});
      await check(page, shot, width < 681).catch(async err => {await shot('failed'); throw err});
      await page.close();
    }
    console.log('Lines and comments on a picture move, undo and reach the agent.');
  } finally { await browser.close(); }
})().catch(err => {console.error(err);process.exitCode=1;});
