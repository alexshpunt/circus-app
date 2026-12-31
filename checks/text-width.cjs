// The width of the text: the three dots next to the button of the side panel set it for all chats, one width for a chat alone
// and one for a chat with its side panel open. The panel takes the room that the text leaves.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative,reloadNative} = require('./lib/native.cjs');
const {openView} = require('./lib/panel.cjs');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({viewport:{width:1800,height:900}}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.stack));
  await openNative(page);
  const app = appOf(page),at = selector => app.locator(selector);
  const dots = at('#chatOptions'),menu = at('.chat-options');
  const chosen = menu.locator('div:has(> h2)').filter({hasText:'Text width'}).locator('.button-plate').first().locator('[aria-pressed=true]');
  const shot = name => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/text-width-${name}.png`});
  const open = async name => {
    await at('#projects').getByTitle(new RegExp('^Open '+name+'( · |$)')).click();
    await at('#paneTitle:enabled').filter({hasText:name}).waitFor();
    await at('#chat .turn').first().waitFor();
  };
  // The text and the message field have the same edges.
  const width = async () => {
    const {text,field} = await at('#main').evaluate(main => {
      const edges = (node,inset = 0) => {
        const {left,right} = node.getBoundingClientRect();
        return [left + inset,right - inset].map(Math.round);
      };
      const turn = main.querySelector('#chat .turn');
      return {text:edges(turn,parseFloat(getComputedStyle(turn).paddingLeft)),field:edges(main.querySelector('.compose-stack'))};
    });
    for (const n of [0,1]) assert.ok(Math.abs(text[n] - field[n]) <= 1,`the text ${text} and the field ${field} are in one column`);
    return text[1] - text[0];
  };
  const choose = async name => {
    await dots.click();
    await menu.getByRole('button',{name,exact:true}).click();
    await page.keyboard.press('Escape');
    await menu.waitFor({state:'hidden'});
  };

  await open('Backend');
  // The dots stand to the left of the button of the side panel, with the gap of all small buttons.
  const gap = await at('#chatHeader').evaluate(header => {
    const edge = (id,side) => header.querySelector(id).getBoundingClientRect()[side];
    return [edge('#actToggle','left') - edge('#chatOptions','right'),edge('#actToggle','top') - edge('#chatOptions','top')];
  });
  assert.deepEqual(gap,[0,0],'the plates have 2px of room each');

  const wide = await width();
  await dots.click();
  assert.deepEqual(await chosen.allInnerTexts(),['Wide']);
  await menu.evaluate(node => Promise.all(node.getAnimations().map(({finished}) => finished)));
  await shot('menu');
  const ends = await menu.evaluate(node => node.getBoundingClientRect().right - document.getElementById('chatOptions').getBoundingClientRect().right);
  assert.ok(Math.abs(ends) <= 1,`the menu ends ${ends}px from the end of its button`);
  // The keys work, and the focus goes back to the button.
  await menu.getByRole('button',{name:'Medium',exact:true}).press('Enter');
  await page.keyboard.press('Escape');
  assert.ok(await dots.evaluate(node => node === node.getRootNode().activeElement));
  const medium = await width();
  await shot('medium');
  await choose('Narrow');
  const narrow = await width();
  await shot('narrow');
  for (const [seen,line] of [[wide,1040],[medium,780],[narrow,520]]) assert.ok(Math.abs(seen - line) <= 1,`${wide}, ${medium}, ${narrow}`);

  // In a low window the cards above the message field stand in the middle of the chat.
  const overText = () => at('#chat').hover({position:{x:200,y:20}});
  // At the end of the chat the end stays in view. In the middle the text that the user reads stays.
  const chat = at('#chat'),toEnd = () => chat.evaluate(node => node.scrollHeight - node.scrollTop - node.clientHeight);
  assert.ok(await toEnd() < 2);
  await choose('Wide');
  assert.ok(await toEnd() < 2);
  await page.setViewportSize({width:1800,height:420});
  await overText();
  await page.mouse.wheel(0,-150);
  await page.waitForTimeout(300);
  const read = () => chat.evaluate(node => {
    window.read ??= [...node.querySelectorAll('.bubble,.md>*,summary')].find(block => block.getBoundingClientRect().bottom > node.getBoundingClientRect().top);
    return window.read.getBoundingClientRect().top;
  });
  const before = await read();
  assert.ok(await toEnd() > 20,'the chat is long enough to scroll');
  await choose('Narrow');
  await page.waitForTimeout(100);
  assert.ok(Math.abs(await read() - before) < 2,`the text moved from ${before} to ${await read()}`);
  await page.setViewportSize({width:1800,height:900});

  // All chats have it.
  await open('Product name');
  assert.equal(await at('#main.split').count(),0,'the sample has no open panel');
  assert.ok(Math.abs(await width() - narrow) <= 1);
  await choose('Wide');

  // The open panel has a width of the text of its own, narrow at first, and takes all the room that this text leaves.
  const pane = () => at('#main').evaluate(main => {
    const {clientWidth,offsetWidth} = main.querySelector('#chat'),bar = offsetWidth - clientWidth;
    return {space:main.clientWidth,chat:offsetWidth - bar,bar,panel:parseFloat(main.style.getPropertyValue('--right-size'))};
  });
  const pressed = () => chosen.innerText();
  const LINES = {Wide:1040,Medium:780,Narrow:520},INSETS = 66;
  await openView(app,'Files');
  await shot('panel');
  assert.ok(Math.abs(await width() - narrow) <= 1,`the text gets ${await width()}px with the panel`);
  await dots.click();
  assert.equal(await pressed(),'Narrow');
  assert.match(await menu.innerText(),/all chats, side panel open/);
  await menu.evaluate(node => Promise.all(node.getAnimations().map(({finished}) => finished)));
  await shot('panel-menu');
  assert.ok(await menu.locator('.button-plate').first().locator('button').evaluateAll(rows => rows.length === 3 && rows.every(row => {
    const {left,right,top,bottom} = row.getBoundingClientRect();
    return row.contains(document.elementFromPoint((left + right)/2,(top + bottom)/2));
  })),'nothing covers the menu next to the panel');
  // The user tries the widths one after the other, so the open card does not run away with its button.
  const cardAt = () => menu.evaluate(node => Math.round(node.getBoundingClientRect().left)),first = await cardAt();
  for (const name of ['Medium','Wide','Narrow']) {
    await menu.getByRole('button',{name,exact:true}).click();
    assert.equal(await cardAt(),first,`the card stays after ${name}`);
  }
  await page.keyboard.press('Escape');
  for (const size of [1440,1920,2560]) {
    await page.setViewportSize({width:size,height:900});
    for (const [name,line] of Object.entries(LINES)) {
      await choose(name);
      const {space,chat,bar,panel} = await pane(),free = space - 1 - bar - line - INSETS;
      const wanted = Math.min(space - 361,Math.max(320,free));
      console.log(`${size}px ${name}: chat ${chat + bar}px, panel ${panel}px`);
      assert.ok(Math.abs(panel - wanted) <= 1,`${name} in ${size}px: the panel has ${panel} and not ${wanted}px`);
      if (free >= 320) assert.ok(Math.abs(await width() - line) <= 1,`${name} in ${size}px: no room stays beside the text`);
      await shot(`${size}-${name.toLowerCase()}`);
    }
  }
  // The page sees the new size of its window one frame later.
  const windowOf = async width => {
    await page.setViewportSize({width,height:900});
    await at('#main').evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  };
  await windowOf(1920);

  // A width that the user set stays: after the panel was closed, in another window size and after a visit to another chat.
  const grip = at('#divider'),size = async () => (await pane()).panel,automatic = await size();
  const drag = async by => {
    const {x,width,y,height} = await grip.boundingBox();
    await page.mouse.move(x + width/2,y + height/2);
    await page.mouse.down();
    if (by) await page.mouse.move(x + width/2 + by,y + height/2,{steps:4});
    await page.mouse.up();
  };
  await drag(100);
  assert.equal(await size(),automatic - 100);
  await at('#closePane').click();
  await at('#actToggle').click();
  assert.equal(await size(),automatic - 100);
  await windowOf(2200);
  assert.equal(await size(),automatic - 100,'the panel does not grow with the window');
  await windowOf(1920);
  // The width of the text for a chat alone has nothing to do with the panel.
  await at('#closePane').click();
  await choose('Medium');
  await choose('Wide');
  await at('#actToggle').click();
  assert.equal(await size(),automatic - 100);
  // A size in the menu is a later choice, so the panel follows the text again. This is so for the same size too.
  await choose('Narrow');
  assert.equal(await size(),automatic,'the same size resets the panel');
  await windowOf(2200);
  assert.equal(await size(),automatic + 280,'the panel grows with the window');
  await windowOf(1920);
  await drag(100);
  await choose('Medium');
  assert.equal(await size(),automatic - (LINES.Medium - LINES.Narrow));
  await choose('Narrow');
  assert.equal(await size(),automatic);
  await grip.press('ArrowRight');
  await grip.press('ArrowRight');
  assert.equal(await size(),automatic - 32);
  await grip.dblclick();
  assert.equal(await size(),automatic);
  // A press on the edge without a move sets no width.
  await drag(0);
  await windowOf(2200);
  assert.equal(await size(),automatic + 280);
  await windowOf(1920);

  // The choice in one chat leaves the width that the user set in another one.
  await drag(60);
  await open('Website');
  if (!await at('#main.split').count()) await page.keyboard.press('Control+j');
  await choose('Medium');
  await choose('Narrow');
  assert.equal(await size(),automatic);
  await open('Product name');
  assert.equal(await size(),automatic - 60);
  await reloadNative(page);
  await open('Product name');
  await at('#main.split').waitFor();
  assert.equal(await size(),automatic - 60,'the width is there after a start of the app');
  await grip.dblclick();
  assert.equal(await size(),automatic);

  // Usage needs little room. When it opens the panel, it gets only that, and the text stays as in a chat alone.
  const SMALL = 400,chip = at('#contextChip'),isAlone = async () => Math.abs(await width() - wide) <= 1;
  await at('#closePane').click();
  await chip.click();
  assert.equal(await size(),SMALL);
  assert.ok(await isAlone(),'the text stays beside a small panel');
  await shot('usage');
  await dots.click();
  assert.equal(await pressed(),'Wide');
  assert.match(await menu.innerText(),/all chats, side panel small/);
  await page.keyboard.press('Escape');
  // Nothing jumps in the open panel, also with a view that has more to show. A double click gives this view its own width.
  await openView(app,'Files');
  assert.equal(await size(),SMALL);
  assert.ok(await isAlone(),'another tab does not change the text');
  await shot('files-in-small');
  await grip.dblclick();
  assert.equal(await size(),automatic);
  assert.ok(Math.abs(await width() - narrow) <= 1);
  await chip.click();
  assert.equal(await size(),automatic,'Usage does not change an open panel');
  // The user sets the width of the small views apart from the others. It stays, also after a start of the app.
  await at('#closePane').click();
  await at('#actToggle').click();
  assert.equal(await size(),SMALL);
  await drag(-50);
  await at('#closePane').click();
  await at('#actToggle').click();
  assert.equal(await size(),SMALL + 50);
  await reloadNative(page);
  await open('Product name');
  await at('#main.split').waitFor();
  assert.equal(await size(),SMALL + 50,'the small panel is there after a start of the app');
  await grip.dblclick();
  assert.equal(await size(),SMALL);
  await openView(app,'Files');
  await at('#closePane').click();
  await at('#actToggle').click();
  assert.equal(await size(),automatic,'Files opens the panel with all the room');

  // The dots stay in the header of the chat. An expanded panel hides the text and its button.
  await at('#expandPanel').click();
  await dots.waitFor({state:'hidden'});
  await at('#expandPanel').click();
  await dots.waitFor();

  // Without the panel the chat has its own width again. The text that the user reads stays in its place both times.
  await at('#closePane').click();
  assert.ok(Math.abs(await width() - wide) <= 1);
  await dots.click();
  assert.equal(await pressed(),'Wide');
  assert.match(await menu.innerText(),/all chats, side panel closed/);
  await page.keyboard.press('Escape');
  await open('Backend');
  await page.setViewportSize({width:1920,height:420});
  await overText();
  await page.mouse.wheel(0,-150);
  await page.waitForTimeout(300);
  await page.evaluate(() => {for (const frame of document.querySelectorAll('iframe')) delete frame.contentWindow.read});
  const start = await read();
  assert.ok(await toEnd() > 20,'the chat is long enough to scroll');
  for (const step of ['open','close']) {
    await page.keyboard.press('Control+j');
    await page.waitForTimeout(200);
    const now = await read();
    assert.ok(Math.abs(now - start) < 2,`${step}: the text moved from ${start} to ${now}`);
  }
  await page.setViewportSize({width:1800,height:900});

  // Both choices are there after a start of the app.
  await choose('Medium');
  await reloadNative(page);
  await at('#chat .turn').first().waitFor();
  assert.equal(await at('html').getAttribute('data-text-width'),'medium');
  await page.keyboard.press('Control+j');
  await at('#main.split').waitFor();
  assert.equal(await at('html').getAttribute('data-text-width'),'narrow');
  await page.keyboard.press('Control+j');

  // A new chat has no text, so it has no dots.
  await at('#projects .create').getByTitle('New chat').click();
  await at('#paneTitle').filter({hasText:'New chat'}).waitFor();
  await dots.waitFor({state:'hidden'});

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The three dots next to the button of the side panel set the width of the text for all chats, and the side panel takes the rest.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
