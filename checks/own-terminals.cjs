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
  const tab = find('#docExtension-terminals'),names = tab.locator('.term-names'),named = textsOf(names.getByRole('tab')),tabs = textsOf(find('.pane-tab:visible'));
  const pane = find('.term-pane:visible'),screen = pane.locator('.term-screen'),foot = pane.locator('.term-foot'),plus = tab.getByRole('button',{name:'Start a terminal of your own'});
  const printed = text => screen.locator('.term-row').filter({hasText:text}).first().waitFor();
  const closeTab = name => find('.pane-tab',{hasText:name}).click({button:'middle'});

  // Terminals has one row in a new tab. With nothing to show it starts one at once. A start that fails gives the reason, and Enter tries again.
  await page.evaluate(() => {window.startFails = 'The core does not answer'});
  await openView(app,'Terminals');
  await find('body').getByText('The terminal did not start: The core does not answer').first().waitFor();
  await find('.term-empty:visible').getByText('No terminal runs').waitFor();
  await looks('empty');
  await page.evaluate(() => {window.startFails = undefined});
  await page.keyboard.press('Enter');
  await printed('ada@shop');
  await leave(1);
  await find('.term-empty:visible').getByText('No terminal runs').waitFor();
  await closeTab('Terminals');
  await openView(app,'Terminals');
  assert.equal(await find('#docNew .view-row').filter({hasText:'Terminal'}).count(),1);
  await printed('ada@shop');
  await until(named,['Terminal']);

  // The empty tab hid the buttons of a terminal.
  for (const name of ['Open in a tab of its own','Stop this terminal']) assert.ok(await tab.getByRole('button',{name}).isVisible(),name);
  // It runs in the folder of the chat. The keys go into it at once, and the plus starts one more each time.
  await page.keyboard.type('ls');
  await page.keyboard.press('Enter');
  const first = await idOf(1);
  await until(() => page.evaluate(() => window.keys),['l','s','\r'].map(key => [first,key]));
  await plus.click();
  await until(named,['Terminal','Terminal 2']);
  await names.getByRole('tab',{name:'Terminal 2, yours',selected:true}).waitFor();
  const started = await page.evaluate(() => window.started);
  assert.deepEqual(started.map(({folder}) => folder),[SHOP,SHOP,SHOP]);
  assert.equal(new Set(started.map(({chat}) => chat)).size,1);

  // The user tells them from those of the agent. Those of the agent only have the row above the message field.
  const showAgentTerminal = () => page.evaluate(() => {
    print('server','ready on port 3000\r\n');
    tell('shop',{sessionUpdate:'terminal_update',terminalId:'server',command:'npm run dev',capabilities:{cancel:{}},_meta:{'app.circus/background':
      {name:'dev-server',machine:null,program:'node',toolCallId:'call',startedAt:new Date().toISOString(),endedAt:null}}});
    tell('shop',{sessionUpdate:'state_update',state:'idle',background:[{type:'terminal',terminalId:'server'}]});
  });
  await showAgentTerminal();
  await until(named,['dev-server','Terminal','Terminal 2']);
  assert.equal(await names.locator('button .ico').count(),2);
  assert.match(await find('.term-call').innerText(),/^\s*1 terminal\s*dev-server\s*$/);
  await foot.getByText('Yours').waitFor();
  assert.equal(await foot.getByText('the agent will know').count(),0);
  assert.ok(await tab.getByRole('button',{name:'Show the step that started it'}).isHidden());
  await looks('list');

  // The next message says nothing about the typing.
  await find('#input,.composer [contenteditable=true]').first().click();
  await page.keyboard.type('Go on');
  await page.keyboard.press('Enter');
  await until(() => page.evaluate(() => window.prompts.length),1);
  assert.equal(await page.evaluate(() => window.prompts[0].trim()),'Go on');

  // A terminal that starts does not take the keys from a message that the user writes in the meantime.
  await plus.evaluate(button => {
    button.click();
    document.querySelector('#input,.composer [contenteditable=true]').focus();
  });
  await names.getByRole('tab',{name:'Terminal 3, yours',selected:true}).waitFor();
  assert.ok(await find('body').evaluate(() => document.activeElement.matches('#input,.composer [contenteditable=true]')),'The message field keeps the focus');
  await leave(3);
  await until(named,['dev-server','Terminal','Terminal 2']);

  // The buttons of the comments stand at the end of the names, and those of the terminal in its last line.
  const bar = tab.locator('.term-bar'),pen = bar.getByRole('button',{name:'Draw on the view'}),count = bar.locator('.review-count');
  assert.equal(await tab.locator('.review-bar:visible').count(),1,'one bar only');
  for (const button of [pen,bar.getByRole('button',{name:'Select element'}),count]) assert.ok(await button.isVisible());
  assert.ok(await bar.locator('.inspect-name').isHidden());
  assert.ok(await foot.getByRole('button',{name:'Stop this terminal'}).isVisible());
  // The keyboard gets to both, and back into the terminal.
  await screen.click();
  await page.keyboard.press('Shift+F6');
  await foot.locator('.icon-button:focus').waitFor();
  await page.keyboard.press('F6');
  await page.keyboard.press('F6');
  await names.locator('[aria-selected=true]:focus').waitFor();
  await page.keyboard.press('F6');
  await screen.locator(':focus').waitFor();
  // The names stay in reach of the mouse while the user draws.
  await pen.click();
  await tab.locator('.picture-bar.over').waitFor();
  await shot('drawing');
  await names.getByRole('tab',{name:'Terminal, yours'}).click();
  await names.getByRole('tab',{name:'Terminal, yours',selected:true}).waitFor();
  await tab.locator('.picture-bar').waitFor({state:'hidden'});

  // With many of them the row scrolls. The one in use stays in view, and so do the buttons at the end.
  for (let number = 3; number <= 10; number++) {
    await plus.click();
    await names.getByRole('tab',{name:`Terminal ${number}, yours`,selected:true}).waitFor();
  }
  const isInRow = async name => {
    const [part,row] = await Promise.all([names.getByRole('tab',{name,selected:true}).boundingBox(),names.boundingBox()]);
    return part.x >= row.x - 1 && part.x + part.width <= row.x + row.width + 1;
  };
  for (const width of [1500,1000,620]) {
    await page.setViewportSize({width,height:950});
    await until(() => isInRow('Terminal 10, yours'),true);
    const end = await bar.boundingBox();
    for (const button of [plus,pen,count]) {
      const box = await button.boundingBox();
      assert.ok(box.x >= end.x && box.x + box.width <= end.x + end.width,`a button left the bar at ${width}`);
    }
    assert.ok(await count.evaluate(node => node.scrollWidth <= node.clientWidth),`the number has too little room at ${width}`);
    await shot('many-' + width);
  }
  await page.setViewportSize({width:1500,height:950});
  await names.locator('[aria-selected=true]').press('ArrowRight');
  await until(() => isInRow(/^dev-server$/),true);
  await shot('many-first');
  for (let number = 3; number <= 10; number++) await leave(number);
  await until(named,['dev-server','Terminal','Terminal 2']);

  // One can have a tab of its own. To close the tab does not stop it.
  await plus.click();
  await until(named,['dev-server','Terminal','Terminal 2','Terminal 3']);
  await tab.getByRole('button',{name:'Open in a tab of its own'}).click();
  await until(tabs,['Terminals 3','Terminal 3']);
  await printed('ada@shop');
  await page.keyboard.type('x');
  const third = await idOf(3);
  await until(() => page.evaluate(() => window.keys.at(-1)),[third,'x']);
  await looks('own-tab');
  await closeTab('Terminal 3');
  await until(named,['dev-server','Terminal','Terminal 2','Terminal 3']);
  assert.equal((await shells()).length,3);

  // exit takes one off the list. One that failed stays until Clear.
  await leave(3);
  await until(named,['dev-server','Terminal','Terminal 2']);
  await names.getByRole('tab',{name:/^Terminal 2/}).click();
  await leave(2,1);
  await foot.getByText(/exit 1/).waitFor();
  await printed('ada@shop');
  await looks('failed-shell');
  await foot.getByRole('button',{name:'Clear'}).click();
  await until(named,['dev-server','Terminal']);

  // The next one takes the number that is free.
  await plus.click();
  await until(named,['dev-server','Terminal','Terminal 2']);
  await tab.getByRole('button',{name:'Open in a tab of its own'}).click();
  const name = 'Terminal 2';
  await until(tabs,['Terminals 2',name]);

  // After a restart of Circus the tab has its terminal again.
  await page.waitForTimeout(STORED_MS);
  await reload(page);
  await find('#chat .reply').first().waitFor();
  await printed('ada@shop');
  await until(tabs,['Terminals 1',name]);
  // Stop ends one, and its tab goes.
  await pane.getByRole('button',{name:'Stop this terminal'}).click();
  await until(tabs,['Terminals 1']);
  await until(named,['Terminal']);
  assert.deepEqual((await shells()).map(({id}) => id),[first]);

  // The middle button on a name ends a terminal of the user, and leaves those of the agent.
  await plus.click();
  await until(named,['Terminal','Terminal 2']);
  await showAgentTerminal();
  await until(named,['dev-server','Terminal','Terminal 2']);
  await names.getByRole('tab',{name:'dev-server'}).click({button:'middle'});
  // The cross does the same. Only the terminals of the user have one.
  assert.equal(await names.locator('.tab',{hasText:'dev-server'}).locator('.dismiss').count(),0);
  await names.locator('.tab',{hasText:'Terminal 2'}).locator('.dismiss').click();
  await until(named,['dev-server','Terminal']);
  assert.deepEqual(await page.evaluate(() => window.stopped),[]);
  assert.deepEqual((await shells()).map(({id}) => id),[first]);

  // The search over all chats finds a terminal of the user by its address, and Enter goes to it, also when its tab is closed.
  await page.evaluate(id => {
    window.answerCore = ({op,terminal}) => op === 'chat_in' ? {error:'The terminal is gone'} : op === 'shell_at' ? terminal === 't9' ? {result:id} : {error:'No terminal'} : undefined;
  },first);
  const finder = page.locator('#projects .finder input[type=text]'),hit = page.locator('#projects #found > .entry').first();
  async function goToTerminal() {
    await finder.fill('t9');
    await hit.locator('.word').getByText('t9',{exact:true}).waitFor();
    assert.equal(await hit.locator('.name').textContent(),'Shop');
    await looks('address');
    await finder.press('Enter');
    await names.getByRole('tab',{name:'Terminal, yours',selected:true}).waitFor();
    await until(() => pane.evaluate(element => element.contains(document.activeElement)),true);
  }
  await names.getByRole('tab',{name:'dev-server'}).click();
  await goToTerminal();
  await closeTab('Terminals');
  await goToTerminal();
  await finder.fill('');

  // They stand under their chat in the sidebar, as helpers do: folded as icons, and open as rows. Those of the agent do not.
  const tree = page.locator('#projects #list'),chatRow = tree.locator('.row.current'),icons = tree.locator('.crew .dot');
  const rows = textsOf(tree.locator('.row[data-id^="terminal:"] .name')),fold = name => chatRow.getByRole('button',{name});
  await plus.click();
  await until(named,['dev-server','Terminal','Terminal 2']);
  await until(() => icons.evaluateAll(all => all.map(icon => icon.title)),['Open Terminal of Shop','Open Terminal 2 of Shop']);
  await looks('sidebar-folded');
  await icons.first().click();
  await names.getByRole('tab',{name:'Terminal, yours',selected:true}).waitFor();
  await until(() => pane.evaluate(element => element.contains(document.activeElement)),true);
  await fold('Show 2 terminals of Shop').click();
  await until(rows,['Terminal','Terminal 2']);
  await looks('sidebar-open');
  // The keyboard goes to one, also when the tab Terminals is closed.
  await closeTab('Terminals');
  await chatRow.locator('.primary').focus();
  for (const key of ['ArrowDown','ArrowDown','Enter']) await page.keyboard.press(key);
  await names.getByRole('tab',{name:'Terminal 2, yours',selected:true}).waitFor();
  // The cross ends one. A failure gives the reason, and the row stays.
  const last = tree.locator('.row',{hasText:'Terminal 2'}),end = last.getByRole('button',{name:'End Terminal 2'});
  await page.evaluate(() => {window.endFails = 'The core does not answer'});
  await last.hover();
  await end.click();
  await find('body').getByText('Terminal 2 did not end: The core does not answer').first().waitFor();
  await page.evaluate(() => {window.endFails = undefined});
  await last.hover();
  await end.click();
  await until(rows,['Terminal']);
  await until(named,['dev-server','Terminal']);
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
