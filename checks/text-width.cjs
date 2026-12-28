// The width of the text: the three dots after the name of a chat set it for all chats, and it stays.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative,reloadNative} = require('./lib/native.cjs');
const {openView} = require('./lib/panel.cjs');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({viewport:{width:1600,height:900}}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.stack));
  await openNative(page);
  const app = appOf(page),at = selector => app.locator(selector);
  const dots = page.locator('.chat-bar:visible').getByTitle('Text width'),menu = page.locator('.width-menu.show');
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
    await menu.getByRole('menuitemradio',{name}).click();
    await menu.waitFor({state:'hidden'});
  };

  await open('Backend');
  // The dots stand right after the name, with the gap of all small buttons.
  const gap = await page.evaluate(() => {
    const bar = document.querySelector('.window').shadowRoot.querySelector('.chat-bar');
    return bar.querySelector('.icon-button').getBoundingClientRect().left - bar.querySelector('.chat-tab').getBoundingClientRect().right;
  });
  assert.equal(gap,0,'the plates have 2px of room each');

  const wide = await width();
  await dots.click();
  assert.deepEqual(await menu.locator('[aria-checked=true]').allInnerTexts(),['Wide Text']);
  await menu.evaluate(node => Promise.all(node.getAnimations().map(({finished}) => finished)));
  await shot('menu');
  // The keys work, and the focus goes back to the button.
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  assert.ok(await dots.evaluate(node => node === node.getRootNode().activeElement));
  const medium = await width();
  await shot('medium');
  await choose('Narrow Text');
  const narrow = await width();
  await shot('narrow');
  for (const [seen,line] of [[wide,780],[medium,650],[narrow,520]]) assert.ok(Math.abs(seen - line) <= 1,`${wide}, ${medium}, ${narrow}`);

  // At the end of the chat the end stays in view. In the middle the text that the user reads stays.
  const chat = at('#chat'),toEnd = () => chat.evaluate(node => node.scrollHeight - node.scrollTop - node.clientHeight);
  assert.ok(await toEnd() < 2);
  await choose('Wide Text');
  assert.ok(await toEnd() < 2);
  await page.setViewportSize({width:1600,height:420});
  await chat.hover();
  await page.mouse.wheel(0,-150);
  await page.waitForTimeout(300);
  const read = () => chat.evaluate(node => {
    window.read ??= [...node.querySelectorAll('.bubble,.md>*,summary')].find(block => block.getBoundingClientRect().bottom > node.getBoundingClientRect().top);
    return window.read.getBoundingClientRect().top;
  });
  const before = await read();
  assert.ok(await toEnd() > 20,'the chat is long enough to scroll');
  await choose('Narrow Text');
  await page.waitForTimeout(100);
  assert.ok(Math.abs(await read() - before) < 2,`the text moved from ${before} to ${await read()}`);
  await page.setViewportSize({width:1600,height:900});

  // All chats have it, also next to the side panel and after a start of the app.
  await open('Website');
  assert.ok(Math.abs(await width() - narrow) <= 1);
  await openView(app,'Files');
  assert.ok(await width() <= narrow + 1);
  await shot('panel');
  await reloadNative(page);
  await at('#chat .turn').first().waitFor();
  assert.equal(await at('html').getAttribute('data-text-width'),'narrow');
  await dots.click();
  assert.deepEqual(await menu.locator('[aria-checked=true]').allInnerTexts(),['Narrow Text']);
  await page.keyboard.press('Escape');

  // A new chat has no text, so it has no dots.
  await at('#projects .create').getByTitle('New chat').click();
  await at('#paneTitle').filter({hasText:'New chat'}).waitFor();
  await dots.waitFor({state:'hidden'});

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The three dots after the name set one width of the text for all chats.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
