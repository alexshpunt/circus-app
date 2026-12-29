// The width of the text: the three dots next to the button of the side panel set it for all chats, and it stays.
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
  assert.deepEqual(await menu.locator('[aria-pressed=true]').allInnerTexts(),['Wide']);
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

  // At the end of the chat the end stays in view. In the middle the text that the user reads stays.
  const chat = at('#chat'),toEnd = () => chat.evaluate(node => node.scrollHeight - node.scrollTop - node.clientHeight);
  assert.ok(await toEnd() < 2);
  await choose('Wide');
  assert.ok(await toEnd() < 2);
  await page.setViewportSize({width:1800,height:420});
  await chat.hover();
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

  // All chats have it, also next to the side panel and after a start of the app.
  await open('Website');
  assert.ok(Math.abs(await width() - narrow) <= 1);
  await openView(app,'Files');
  assert.ok(await width() <= narrow + 1);
  await shot('panel');
  // The dots stay in the header of the chat. An expanded panel hides the text and its button.
  await dots.click();
  await menu.evaluate(node => Promise.all(node.getAnimations().map(({finished}) => finished)));
  await shot('panel-menu');
  assert.ok(await menu.locator('.button-plate button').evaluateAll(rows => rows.length === 3 && rows.every(row => {
    const {left,right,top,bottom} = row.getBoundingClientRect();
    return row.contains(document.elementFromPoint((left + right)/2,(top + bottom)/2));
  })),'nothing covers the menu next to the panel');
  await page.keyboard.press('Escape');
  await at('#expandPanel').click();
  await dots.waitFor({state:'hidden'});
  await at('#expandPanel').click();
  await dots.waitFor();
  await reloadNative(page);
  await at('#chat .turn').first().waitFor();
  assert.equal(await at('html').getAttribute('data-text-width'),'narrow');
  await dots.click();
  assert.deepEqual(await menu.locator('[aria-pressed=true]').allInnerTexts(),['Narrow']);
  await page.keyboard.press('Escape');

  // A new chat has no text, so it has no dots.
  await at('#projects .create').getByTitle('New chat').click();
  await at('#paneTitle').filter({hasText:'New chat'}).waitFor();
  await dots.waitFor({state:'hidden'});

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The three dots next to the button of the side panel set one width of the text for all chats.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
