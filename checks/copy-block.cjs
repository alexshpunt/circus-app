// Copy of text, code blocks and tables: what the clipboard gets, in the chat and in Files.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openView,openFile} = require('./lib/panel.cjs');
const {openWithExtensions} = require('./lib/extension-agent.cjs');
const CODE = 'if (a < b && c) {\n  run("x");\n\n  stop();\n}';
const TABLE = '| Name | Price |\n| --- | ---: |\n| **Brass** <new> | "40" |';
const indent = (text,by) => text.replace(/^(?=.)/gm,by);

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({viewport:{width:1600,height:900},permissions:['clipboard-read','clipboard-write']});
  const page = await context.newPage(),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  const shot = name => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/copy-block-${name}.png`});
  const copied = async button => {
    await page.evaluate(() => navigator.clipboard.writeText('nothing'));
    await button.click();
    await page.waitForFunction(async () => await navigator.clipboard.readText() !== 'nothing');
    return page.evaluate(() => navigator.clipboard.readText());
  };

  // A document in Files.
  await page.goto(pathToFileURL('prototype.html').href + '#projects');
  const samples = appOf(page);
  await samples.locator('#projects .row').filter({has:page.locator('.name',{hasText:/^Website$/})}).locator('.primary').click();
  await openView(samples,'Files');
  await openFile(samples,'README.md');
  assert.equal(await copied(samples.locator('#docFiles .md .copy-block').first()),'npm install\nnpm start');
  await shot('file');

  // Every kind of block in an answer.
  await page.goto('about:blank');
  const reply = ['**Harbor** *plan*.','','```js',CODE,'```','','Indented:','',indent(CODE,'    '),'',TABLE,'','1. In a list:','',indent('```\n' + CODE + '\n```','   '),'',indent(TABLE,'   '),'',indent(TABLE,'> ')].join('\n');
  const app = await openWithExtensions(page,{extensions:{},entries:[],reply}),at = selector => app.locator(selector);
  await at('#chat .response .copy-block').first().waitFor();
  const buttons = at('#chat .response .copy-block'),got = [];
  for (let i = 0; i < await buttons.count(); i++) got.push(await copied(buttons.nth(i)));
  assert.deepEqual(got,[CODE,CODE,TABLE,CODE,TABLE,TABLE]);
  await shot('blocks');

  // The button is level with the first line and covers no code.
  const places = await at('#chat .response pre').evaluateAll(all => all.map(pre => {
    const box = pre.getBoundingClientRect(),button = pre.querySelector('.copy-block').getBoundingClientRect();
    const range = new Range();
    range.selectNodeContents(pre.querySelector('code'));
    const lines = [...range.getClientRects()],middle = lines[0].top + lines[0].height / 2;
    return {level:Math.abs(button.top + button.height / 2 - middle) < 1,even:Math.abs(button.top - box.top - (box.right - button.right)) < .5,
      inside:button.bottom <= box.bottom,free:lines.every(line => line.right <= button.left)};
  }));
  for (const place of places) assert.deepEqual(place,{level:true,even:true,inside:true,free:true});
  // The button adds no words, so comments and the Copy of the whole answer stay as they were.
  assert.equal(await at('#chat .response pre').first().evaluate(pre => pre.textContent),CODE + '\n');

  const word = at('#chat .response strong').first(),menu = at('.chat-text-menu');
  const item = name => menu.locator('button').filter({hasText:name});
  const right = () => word.click({button:'right'});
  await right();
  await menu.waitFor();
  await menu.evaluate(node => Promise.all(node.getAnimations().map(animation => animation.finished)));
  await shot('menu');
  assert.equal(await copied(item('Copy')),'Harbor');

  // Drag across two styles. The comment tools must give the menu the whole selection.
  await word.click();
  const first = await word.boundingBox(),last = await at('#chat .response em').first().boundingBox();
  const y = first.y + first.height / 2;
  await page.mouse.move(first.x + 1,y);
  await page.mouse.down();
  await page.mouse.move(last.x + last.width - 1,y,{steps:10});
  await page.mouse.up();
  assert.equal(await word.evaluate(() => String(getSelection())),'Harbor plan');
  const tools = at('.feedback-popup');
  await tools.waitFor();
  await right();
  await tools.waitFor({state:'hidden'});
  assert.equal(await copied(item('Copy')),'Harbor plan');

  await page.setViewportSize({width:680,height:720});
  await word.dblclick();
  await tools.waitFor();
  await right();
  await page.keyboard.press('Escape');
  await menu.waitFor({state:'hidden'});
  await page.keyboard.press('Shift+F10');
  await menu.waitFor();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  assert.equal(await at('#chatFind input[type=text]').inputValue(),'Harbor');
  await page.keyboard.press('Escape');
  await right();
  await item('Select all').click();
  const selection = await at('#chat').evaluate(chat => {
    const s = getSelection();
    return {inside:chat.contains(s.anchorNode) && chat.contains(s.focusNode),text:String(s)};
  });
  assert.ok(selection.inside);
  assert.match(selection.text,/Question[\s\S]*Harbor plan[\s\S]*Brass/);

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('Copy works for words, selections, code blocks and tables.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
