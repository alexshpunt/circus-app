// The search in the side panel: over all its tabs, the terminals and what the chat has shown, and in one tab.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openView,openFile} = require('./lib/panel.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const uneven = require('./lib/gaps.cjs');

const SHOP = '/home/ada/shop',ABOUT = 'app.circus/background',shots = process.env.SHOTS;
const timeOf = number => new Date(Date.UTC(2026,11,27,9,number)).toISOString();
const terminal = (terminalId, command, name) => ({sessionUpdate:'terminal_update',terminalId,command,capabilities:{cancel:{}},
  _meta:{[ABOUT]:{name,machine:null,program:command,toolCallId:'call-' + terminalId,startedAt:timeOf(1),endedAt:null}}});
const said = 'The new lamp is in the catalog, see [the plan](plan.md) and [the lamp supplier](https://lamps.example.com/desk).\n\n![Shop](shop.html)';
const plan = ['# Plan','',...Array.from({length:120},(_, at) => `Step ${at} of the work.`),'Photograph the round **lamp** for the shop.','Then the lamp gets a price.'].join('\n\n');

let failed;
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1500,height:950},reducedMotion:'reduce'}),errors = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror',error => errors.push(error.stack));
  const app = appOf(page),find = (selector, options) => app.locator(selector,options);
  const shot = async name => {if (shots) await page.screenshot({path:`${shots}/panel-search-${name}.png`})};
  failed = async () => {await shot('failed');console.error(errors.join('\n'))};
  const disk = createDisk(SHOP,{'plan.md':plan,'shop.html':'<h1>Shop</h1><p>One round lamp, 40 EUR</p><div style="height:3000px"></div><p>A square lamp, 35 EUR</p>'});
  await openWithDisks(page,{disks:{'':disk},talks:{shop:[{from_user:true,text:'Hi',time:timeOf(0)},{from_user:false,text:said,time:timeOf(1)}]}});
  await openChat(page,{title:'Shop',session:'shop',folder:SHOP});
  await find('#chat .reply').first().waitFor();
  await page.evaluate(text => window.print('tests',text),Array.from({length:300},(_, at) => at === 20 ? '\x1b[32mprice of a lamp is right\x1b[0m' : `test ${at} passed`).join('\r\n'));
  await page.evaluate(updates => {for (const update of updates) tell('shop',update)},[terminal('tests','npm test','shop-tests'),
    {sessionUpdate:'state_update',state:'running',background:[{type:'terminal',terminalId:'tests'}]}]);
  await find('.term-call').waitFor();

  const list = find('.panel-search'),query = list.locator('input'),bar = find('.panel-find'),field = bar.locator('input'),count = bar.locator('.count');
  const rows = async () => (await list.locator('.view-row').allInnerTexts()).map(text => text.replace(/\s*\n\s*/g,' · ').trim());
  const row = name => list.locator('.view-row').filter({has:app.locator(`span:text-is("${name}")`)});
  const lit = name => find('body').evaluate((_, name) => [...CSS.highlights.get(name) ?? []].map(String),name);
  const isQuiet = () => list.getByText('Searching…').waitFor({state:'detached'});

  // From the chat the key still searches all chats, and the button of the panel searches the panel.
  await openView(app,'Files');
  await openFile(app,'plan.md');
  await find('#docFiles').getByText('Step 1 of the work.').waitFor();
  await find('#input').click();
  await page.keyboard.press('Control+Shift+F');
  await list.waitFor({state:'hidden'});
  await find('#findPanel').click();
  await list.getByText('Finds words in').waitFor();
  await page.keyboard.type('lamp');
  await isQuiet();
  await row('shop-tests').waitFor();
  assert.deepEqual(await list.locator('.card-name').allTextContents(),['Open tabs and terminals','Links']);
  const found = await rows();
  assert.ok(found.includes('plan.md · Photograph the round lamp for the shop.'),found.join('\n'));
  assert.ok(found.includes('shop-tests · price of a lamp is right'),found.join('\n'));
  assert.ok(found.some(text => text.startsWith('the lamp supplier')),found.join('\n'));
  assert.deepEqual((await find('body').evaluate(uneven)).problems,[]);
  await shot('list');

  // Escape empties the field, and then the same tab is back.
  await page.keyboard.press('Escape');
  assert.equal(await query.inputValue(),'');
  await page.keyboard.press('Escape');
  await list.waitFor({state:'hidden'});
  assert.ok(await find('#docFiles').isVisible());

  // A found tab opens with the bar and its places, also when the words stand apart.
  await find('#docFiles .review-page:visible').click();
  await page.keyboard.press('Control+Shift+F');
  await page.keyboard.type('shop round');
  await isQuiet();
  await row('plan.md').waitFor();
  await page.keyboard.press('ArrowDown');
  assert.ok(await row('plan.md').evaluate(element => element === document.activeElement));
  await page.keyboard.press('Enter');
  await bar.waitFor();
  await count.getByText('1 of 2').waitFor();
  assert.deepEqual(await lit('panel-found-now'),['round']);
  assert.ok(await find('#docFiles').getByText('Photograph the round').isVisible());
  await field.fill('lamp');
  await count.getByText('1 of 2').waitFor();
  await page.keyboard.press('Enter');
  await count.getByText('2 of 2').waitFor();
  await page.keyboard.press('Enter');
  await count.getByText('1 of 2').waitFor();
  const at = await bar.boundingBox(),under = await find('#docFiles').boundingBox();
  assert.ok(under.y >= at.y + at.height - 1,'the view makes room for the bar');
  await shot('bar');
  await field.fill('zebra');
  await bar.getByText('Nothing found in Files.').waitFor();
  await page.keyboard.press('Escape');
  await bar.waitFor({state:'hidden'});
  assert.deepEqual(await lit('panel-found'),[]);

  // A page in a frame.
  await openFile(app,'shop.html');
  const frame = find('#docFiles iframe').contentFrame();
  await frame.getByText('One round lamp').click();
  await page.keyboard.press('Control+F');
  await field.fill('lamp');
  await count.getByText('1 of 2').waitFor();
  await page.keyboard.press('Enter');
  await count.getByText('2 of 2').waitFor();
  await assert.doesNotReject(frame.locator('body').evaluate(async () => {
    for (let i = 0; i < 100 && scrollY < 1000; i++) await new Promise(requestAnimationFrame);
    if (scrollY < 1000) throw new Error('The page did not scroll');
  }));
  await shot('page');
  // Another tab has no bar of this one.
  await bar.locator('.shut').click();

  // A line of a terminal that is far above the screen.
  await find('#docFiles').press('Control+Shift+F');
  await query.fill('price of a lamp');
  await isQuiet();
  await row('shop-tests').click();
  await find('.term-row').getByText('price of a lamp').first().waitFor();
  await count.getByText('1 of 1').waitFor();
  // The engine can draw the line again, and then its mark comes back.
  await page.waitForTimeout(600);
  assert.deepEqual(await lit('panel-found-now'),['price of a lamp']);
  assert.ok(await find('.term-row').getByText('price of a lamp').first().isVisible());
  await shot('terminal');
  await page.keyboard.press('Escape');

  // In a narrow window, and without a result.
  await page.setViewportSize({width:560,height:900});
  if (!await find('#panelHeader').isVisible()) await find('#actToggle').click();
  await find('#findPanel').click();
  await query.fill('zebra');
  await isQuiet();
  await list.getByText('Nothing in this panel.').waitFor();
  await shot('narrow-none');
  await query.fill('lamp');
  // A hidden copy of an icon with the same names of its gradients takes the color away.
  assert.ok(await find('#findPanel svg [fill^="url("], #findPanel svg [stroke^="url("]').first().evaluate(element => {
    const name = /url\(["']?#([^"')]+)/.exec(element.getAttribute('fill') + element.getAttribute('stroke'))[1];
    return document.getElementById(name).closest('button')?.checkVisibility();
  }));
  await shot('narrow');
  await query.fill('zebra');
  await list.getByRole('button',{name:'Search all chats'}).click();
  await list.waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
  await browser.close();
})().catch(async error => {
  console.error(error);
  await failed?.();
  process.exit(1);
});
