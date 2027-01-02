// The terminals that the user starts in a chat. They stand beside those of the agent, and the agent does not hear of them.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openView} = require('./lib/panel.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const {reload} = require('./lib/native.cjs');
const uneven = require('./lib/gaps.cjs');

const SHOP = '/home/ada/shop',shots = process.env.SHOTS;
// The window stores a change of the layout after one second.
const STORED_MS = 1500;

let failed;
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1500,height:950},reducedMotion:'reduce'}),errors = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror',error => errors.push(error.stack));
  const app = appOf(page),find = (selector, options) => app.locator(selector,options);
  const shot = async name => {if (shots) await page.screenshot({path:`${shots}/own-${name}.png`})};
  failed = async () => {
    await shot('failed');
    console.error(errors.join('\n'));
  };
  // The same view in the dark theme and in a narrow window.
  async function looks(name) {
    assert.deepEqual((await find('body').evaluate(uneven)).problems,[]);
    if (!shots) return;
    await shot(name);
    const paint = theme => Promise.all([page,app].map(place => place.locator('html').first().evaluate((root,theme) => {root.dataset.theme = theme},theme)));
    await paint('ink');
    await shot(name + '-dark');
    await paint('paper');
    await page.setViewportSize({width:620,height:950});
    await shot(name + '-narrow');
    await page.setViewportSize({width:1500,height:950});
  }
  async function until(read, wanted) {
    let seen;
    for (let tries = 0; tries < 80; tries++) {
      seen = await read();
      if (JSON.stringify(seen) === JSON.stringify(wanted)) return;
      await page.waitForTimeout(50);
    }
    assert.deepEqual(seen,wanted);
  }
  const textsOf = place => () => place.allInnerTexts().then(all => all.map(text => text.trim()));
  const shells = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('shells')) ?? []);
  const idOf = async number => (await shells()).find(shell => shell.number === number).id;
  const leave = async (number, code) => page.evaluate(([terminal,code]) => playApp({op:'leave_shell',terminal,code}),[await idOf(number),code]);

  await openWithDisks(page,{disks:{'':createDisk(SHOP,{'readme.md':'# Shop'})},reply:'The shop runs.',start:{id:1,kept:[1]}});
  await openChat(page,{title:'Shop',session:'shop',folder:SHOP});
  await find('#chat .reply').first().waitFor();
  const tabs = textsOf(find('.pane-tab:visible')),selected = textsOf(find('.pane-tab:visible [role=tab][aria-selected=true]'));
  const tabOf = name => find('.pane-tab:visible').filter({hasText:new RegExp('^\\s*' + name + '\\s*$')});
  const pane = find('.term-pane:visible'),screen = pane.locator('.term-screen'),foot = find('.term-foot:visible'),rowsOfNew = textsOf(find('#docNew:visible .view-row>span:not(.ico,.chevron)'));
  const printed = text => screen.locator('.term-row').filter({hasText:text}).first().waitFor();
  const closeTab = name => tabOf(name).click({button:'middle'});
  const isIn = () => find('.term-tab:visible').evaluate(element => element.contains(document.activeElement));
  async function start(name) {
    await find('#addPane').click();
    await find('#docNew .view-row').filter({hasText:/^\s*Terminal\s*$/}).click();
    await until(selected,[name]);
    await printed('ada@shop');
  }

  // A start that fails gives the reason in its tab, and Enter tries again there.
  await page.evaluate(() => {window.startFails = 'The core does not answer'});
  await openView(app,'Terminal');
  await find('.term-empty:visible').getByText('The terminal did not start').waitFor();
  await find('.term-empty:visible').getByText('The core does not answer').waitFor();
  await looks('empty');
  await page.evaluate(() => {window.startFails = undefined});
  await page.keyboard.press('Enter');
  await printed('ada@shop');
  await until(tabs,['Terminal']);
  // The end of its program closes the tab.
  await leave(1);
  await until(tabs,[]);
  // A tab that closes while the start fails leaves nothing behind.
  await page.evaluate(() => {window.startFails = 'The core does not answer'});
  await openView(app,'Terminal');
  await find('.term-empty:visible').getByText('The terminal did not start').waitFor();
  await closeTab('Terminal');
  await until(tabs,[]);
  await page.evaluate(() => {window.startFails = undefined});
  await openView(app,'Terminal');
  await printed('ada@shop');
  await until(tabs,['Terminal']);

  // It runs in the folder of the chat. The keys go into it at once, and the row in a new tab starts one more each time.
  await page.keyboard.type('ls');
  await page.keyboard.press('Enter');
  const first = await idOf(1);
  await until(() => page.evaluate(() => window.keys),['l','s','\r'].map(key => [first,key]));
  await start('Terminal 2');
  await until(tabs,['Terminal','Terminal 2']);
  const started = await page.evaluate(() => window.started);
  assert.deepEqual(started.map(({folder}) => folder),[SHOP,SHOP,SHOP]);
  assert.equal(new Set(started.map(({chat}) => chat)).size,1);

  // One of the agent opens no tab by itself. It has the row above the message field and a row in a new tab.
  const showAgentTerminal = () => page.evaluate(() => {
    print('server','ready on port 3000\r\n');
    tell('shop',{sessionUpdate:'terminal_update',terminalId:'server',command:'npm run dev',capabilities:{cancel:{}},_meta:{'app.circus/background':
      {name:'dev-server',machine:null,program:'node',toolCallId:'call',startedAt:new Date().toISOString(),endedAt:null}}});
    tell('shop',{sessionUpdate:'state_update',state:'idle',background:[{type:'terminal',terminalId:'server'}]});
  });
  await showAgentTerminal();
  await find('.term-call').waitFor();
  assert.match(await find('.term-call').innerText(),/^\s*1 terminal\s*dev-server\s*$/);
  assert.deepEqual(await tabs(),['Terminal','Terminal 2']);
  await foot.getByText('Yours').waitFor();
  assert.equal(await foot.getByText('the agent will know').count(),0);
  assert.ok(await foot.getByRole('button',{name:'Show the step that started it'}).isHidden());
  await looks('tabs');
  await find('#addPane').click();
  await until(async () => (await rowsOfNew()).filter(name => /^Terminal|server/.test(name)),['Terminal','dev-server']);
  await looks('new-tab');
  // A press gets lost when its row is drawn anew below it. So a row stays while those of the agent go and come.
  const rowNow = await find('#docNew .view-row').filter({hasText:/^\s*Terminal\s*$/}).elementHandle();
  const ofAgent = (...ids) => page.evaluate(ids => tell('shop',
    {sessionUpdate:'state_update',state:'idle',background:ids.map(terminalId => ({type:'terminal',terminalId}))}),ids);
  const rowOfServer = find('#docNew .view-row',{hasText:'dev-server'});
  await ofAgent();
  await rowOfServer.waitFor({state:'detached'});
  await ofAgent('server');
  await rowOfServer.waitFor();
  assert.ok(await rowNow.evaluate(row => row.isConnected),'the row Terminal is still the same');
  await closeTab('New tab');

  // The next message says nothing about the typing.
  await find('#input,.composer [contenteditable=true]').first().click();
  await page.keyboard.type('Go on');
  await page.keyboard.press('Enter');
  await until(() => page.evaluate(() => window.prompts.length),1);
  assert.equal(await page.evaluate(() => window.prompts[0].trim()),'Go on');

  // A terminal that starts does not take the keys from a message that the user writes in the meantime.
  await find('#addPane').click();
  await find('#docNew .view-row').filter({hasText:/^\s*Terminal\s*$/}).evaluate(button => {
    button.click();
    document.querySelector('#input,.composer [contenteditable=true]').focus();
  });
  await until(selected,['Terminal 3']);
  await printed('ada@shop');
  assert.ok(await find('body').evaluate(() => document.activeElement.matches('#input,.composer [contenteditable=true]')),'The message field keeps the focus');
  await leave(3);
  await until(tabs,['Terminal','Terminal 2']);

  // The last line has all buttons: first those of the comments, and the one that ends the terminal last.
  const pen = foot.getByRole('button',{name:'Draw on the view'}),count = foot.locator('.review-count');
  assert.equal(await find('.review-bar:visible').count(),1,'one bar only');
  assert.deepEqual(await foot.locator('button:visible').evaluateAll(all => all.map(({title}) => title.split(' ')[0])),['Draw','Select','Annotations','Stop']);
  assert.ok(await foot.locator('.inspect-name').isHidden());
  // The keyboard gets there and back into the terminal.
  await tabOf('Terminal 2').click();
  await until(isIn,true);
  await page.keyboard.press('F6');
  await foot.locator('button:focus').waitFor();
  await page.keyboard.press('F6');
  await screen.locator(':focus').waitFor();
  // The drawing tools stand right above the line.
  await pen.click();
  const drawing = find('.picture-bar.over:visible');
  await drawing.waitFor();
  const [tools,line] = await Promise.all([drawing.boundingBox(),foot.boundingBox()]);
  assert.ok(Math.abs(tools.y + tools.height - line.y) <= 1,'The drawing tools touch the last line');
  await shot('drawing');
  await tabOf('Terminal').click();
  await until(selected,['Terminal']);
  await tabOf('Terminal 2').click();

  // A new tab stands at the same distance behind the last one in each row, and the buttons of the line stay in a narrow window.
  const gap = await find('#paneTabs').evaluate(row => row.nextElementSibling.getBoundingClientRect().left - row.getBoundingClientRect().right);
  assert.ok(Math.abs(gap) < 1,'The box of the plus touches the row of tabs: ' + gap);
  for (const width of [1500,1000,620]) {
    await page.setViewportSize({width,height:950});
    await page.waitForTimeout(150);
    const end = await foot.boundingBox();
    for (const button of await foot.locator('button:visible').all()) {
      const box = await button.boundingBox();
      assert.ok(box.x >= end.x && box.x + box.width <= end.x + end.width,`a button left the line at ${width}`);
    }
    assert.ok(await count.evaluate(node => node.scrollWidth <= node.clientWidth),`the number has too little room at ${width}`);
    await shot('line-' + width);
  }
  await page.setViewportSize({width:1500,height:950});

  // exit takes one off the list, with its tab. One that failed stays until Clear.
  await leave(2,1);
  await foot.getByText(/exit 1/).waitFor();
  await printed('ada@shop');
  await looks('failed-shell');
  await foot.getByRole('button',{name:'Clear'}).click();
  await until(tabs,['Terminal']);

  // The next one takes the number that is free. After a restart of Circus the tabs have their terminals again.
  await start('Terminal 2');
  await page.waitForTimeout(STORED_MS);
  await reload(page);
  await find('#chat .reply').first().waitFor();
  await until(tabs,['Terminal','Terminal 2']);
  await printed('ada@shop');
  // Stop ends one, and its tab goes.
  await foot.getByRole('button',{name:'Stop this terminal'}).click();
  await until(tabs,['Terminal']);
  assert.deepEqual((await shells()).map(({id}) => id),[first]);

  // The cross and the middle button end a terminal of the user. One of the agent runs on without its tab.
  await start('Terminal 2');
  await showAgentTerminal();
  await find('.term-call').click();
  await until(tabs,['Terminal','Terminal 2','dev-server']);
  assert.equal(await tabOf('dev-server').locator('.dismiss').getAttribute('title'),'Close dev-server');
  assert.equal(await tabOf('Terminal 2').locator('.dismiss').getAttribute('title'),'End Terminal 2');
  await closeTab('dev-server');
  // A failure gives the reason. The terminal runs on, and a new tab leads to it.
  await page.evaluate(() => {window.endFails = 'The core does not answer'});
  await tabOf('Terminal 2').hover();
  await tabOf('Terminal 2').locator('.dismiss').click();
  await find('body').getByText('Terminal 2 did not end: The core does not answer').first().waitFor();
  await page.evaluate(() => {window.endFails = undefined});
  await find('#addPane').click();
  await until(async () => (await rowsOfNew()).filter(name => /^Terminal|server/.test(name)),['Terminal','dev-server','Terminal 2']);
  await find('#docNew .view-row').filter({hasText:'Terminal 2'}).click();
  await closeTab('Terminal 2');
  await until(tabs,['Terminal']);
  await until(async () => (await shells()).map(({id}) => id),[first]);
  assert.deepEqual(await page.evaluate(() => window.stopped),[]);

  // The search over all chats finds a terminal of the user by its address, and Enter goes to it.
  await page.evaluate(id => {
    window.answerCore = ({op,terminal}) => op === 'chat_in' ? {error:'The terminal is gone'} : op === 'shell_at' ? terminal === 't9' ? {result:id} : {error:'No terminal'} : undefined;
  },first);
  const finder = page.locator('#projects .finder input[type=text]'),hit = page.locator('#projects #found > .entry').first();
  await find('.term-call').click();
  await until(selected,['dev-server']);
  await finder.fill('t9');
  await hit.locator('.word').getByText('t9',{exact:true}).waitFor();
  assert.equal(await hit.locator('.name').textContent(),'Shop');
  await looks('address');
  await finder.press('Enter');
  await until(selected,['Terminal']);
  await until(isIn,true);
  await finder.fill('');
  await closeTab('dev-server');

  // They stand under their chat in the sidebar, as helpers do: folded as icons, and open as rows. Those of the agent do not.
  const tree = page.locator('#projects #list'),chatRow = tree.locator('.row.current'),icons = tree.locator('.crew .dot');
  const rows = textsOf(tree.locator('.row[data-id^="terminal:"] .name')),fold = name => chatRow.getByRole('button',{name});
  await start('Terminal 2');
  await until(() => icons.evaluateAll(all => all.map(icon => icon.title)),['Open Terminal of Shop','Open Terminal 2 of Shop']);
  await looks('sidebar-folded');
  await icons.first().click();
  await until(selected,['Terminal']);
  await until(isIn,true);
  await fold('Show 2 terminals of Shop').click();
  await until(rows,['Terminal','Terminal 2']);
  await looks('sidebar-open');
  // The keyboard goes to one.
  await chatRow.locator('.primary').focus();
  for (const key of ['ArrowDown','ArrowDown','Enter']) await page.keyboard.press(key);
  await until(selected,['Terminal 2']);
  // The cross ends one. A failure gives the reason, and the row stays. The message of the earlier failure can still be there.
  const last = tree.locator('.row',{hasText:'Terminal 2'}),end = last.getByRole('button',{name:'End Terminal 2'});
  await page.evaluate(() => {window.endFails = 'The core is busy'});
  await last.hover();
  await end.click();
  await find('body').getByText('Terminal 2 did not end: The core is busy').first().waitFor();
  await page.evaluate(() => {window.endFails = undefined});
  await last.hover();
  await end.click();
  await until(rows,['Terminal']);
  await until(tabs,['Terminal']);
  assert.equal(await find('.extension-error').count(),0);
  // They are still there after a restart, and the open chat stays open.
  await page.waitForTimeout(STORED_MS);
  await reload(page);
  await until(rows,['Terminal']);
  await find('#chat .reply').first().waitFor();

  // To delete the chat ends its terminals.
  await page.locator('#projects .row.current').click({button:'right'});
  await page.locator('.sidebar-menu.show').getByRole('menuitem',{name:/^Delete/}).click();
  await page.getByRole('dialog',{name:'Delete chat'}).getByText('Your terminals in it end.').waitFor();
  await page.getByRole('dialog',{name:'Delete chat'}).getByRole('button',{name:'Delete'}).click();
  await until(shells,[]);
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The user starts terminals, works in them, closes their tabs and ends them, and the agent hears nothing.');
})().catch(async error => {
  console.error(error);
  await failed?.();
  process.exit(1);
});
