// The terminals that an agent runs in the background: the row above the message field, the tab with the output, and Stop.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const uneven = require('./lib/gaps.cjs');
const {remember,lost} = require('./lib/kept.cjs');

const SHOP = '/home/ada/shop',ABOUT = 'app.circus/background',shots = process.env.SHOTS;
const ago = seconds => new Date(Date.now() - 1000 * seconds).toISOString();
const terminal = (id, command, {name = null,machine = null,program = '/bin/bash -c ' + command,started = 5,ended,exit}) => ({
  sessionUpdate:'terminal_update',terminalId:id,command,capabilities:ended === undefined ? {cancel:{}} : null,
  _meta:{[ABOUT]:{name,machine,program,toolCallId:'call-' + id,startedAt:ago(started),endedAt:ended === undefined ? null : ago(ended)}},
  ...(ended !== undefined && {exitStatus:{exitCode:exit ?? null}})
});
const runs = (state, ...ids) => ({sessionUpdate:'state_update',state,background:ids.map(id => ({type:'terminal',terminalId:id}))});
const SERVER = 'npm run dev -- --port 3000 --host 0.0.0.0 --strict-port --open=false';

let failed;
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1500,height:950},reducedMotion:'reduce'}),errors = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror',error => errors.push(error.stack));
  const app = appOf(page),find = selector => app.locator(selector);
  const shot = async name => {if (shots) await page.screenshot({path:`${shots}/terminals-${name}.png`})};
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
  // Nothing disappears in a narrow window, as in checks/narrow.cjs.
  async function keepsAll(selector) {
    const body = find('body'),problems = [];
    await page.mouse.move(1498,948);
    assert.ok(await remember(body,selector),selector + ' shows something');
    for (const width of [1000,680,480,380,340]) {
      await page.setViewportSize({width,height:2000});
      await page.waitForTimeout(150);
      problems.push(...(await lost(body)).map(text => `${text} at ${width}`));
    }
    await page.setViewportSize({width:1500,height:950});
    await page.waitForTimeout(150);
    assert.deepEqual(problems,[]);
  }
  failed = async () => {
    await shot('failed');
    console.error(errors.join('\n'));
  };
  const tell = (...updates) => page.evaluate(updates => {for (const update of updates) tell('shop',update)},updates);
  const print = (id, text) => page.evaluate(([id,text]) => {outputs[id] = text},[id,text]);

  await openWithDisks(page,{disks:{'':createDisk(SHOP,{'readme.md':'# Shop'})},reply:'The shop runs.'});
  await openChat(page,{title:'Shop',session:'shop',folder:SHOP});
  await find('#chat .reply').first().waitFor();
  const row = find('.term-call'),tab = find('#docExtension-terminals');
  assert.equal(await row.count(),0,'nothing runs');

  // The row stands there while something runs. A command that the agent waits for does not count.
  await print('server','ready on port 3000\n');
  await tell(
    {sessionUpdate:'tool_call_update',toolCallId:'call-server',title:'npm run dev',kind:'execute',status:'completed'},
    terminal('server',SERVER,{name:'dev-server',program:'node server.js',started:4000}),
    terminal('tests','npm test',{machine:'far',started:70}),
    terminal('lint','npm run lint',{started:900,ended:840,exit:1}),
    {sessionUpdate:'terminal_update',terminalId:'short',command:'ls'},
    runs('running','server','tests'));
  await row.waitFor();
  assert.match(await row.innerText(),/2 terminals\s*dev-server, npm test/);
  const refusal = async () => {
    await page.locator('#projects .row.current').click({button:'right'});
    const text = await page.locator('.sidebar-menu.show').getByRole('menuitem',{name:/^Hide/}).textContent();
    await page.keyboard.press('Escape');
    return text;
  };
  // The agent rests, and the terminal alone keeps its chat in sight.
  await tell(runs('idle','server','tests'));
  let reason;
  for (let tries = 0; tries < 20 && !/Runs a terminal/.test(reason); tries++) reason = await refusal();
  assert.match(reason,/^\s*Hide\s*Runs a terminal\s*$/);
  await tell(runs('running','server','tests'));
  await looks('row');

  // The tab has all of them. Its rows stay while their times go on.
  await row.click();
  const rows = tab.locator('.view-row');
  await tab.getByText('Ended').waitFor();
  assert.match(await tab.innerText(),/Running\s*dev-server\s*1 h 6 min\s*npm test\s*far · 1 min\s*Ended\s*npm run lint\s*exit 1 · 1 min/);
  assert.equal(await find('#tab-docExtension-terminals').innerText().then(words => words.trim()),'Terminals 2');
  await rows.first().evaluate(node => {node.dataset.same = 'yes'});
  await page.waitForTimeout(2300);
  assert.equal(await rows.first().getAttribute('data-same'),'yes');
  await looks('list');
  await keepsAll('#docExtension-terminals');

  // The output grows and follows its end, until the user scrolls up.
  await rows.first().focus();
  await page.keyboard.press('Enter');
  const log = tab.locator('.term-log'),lines = count => Array.from({length:count},(_,index) => `GET /cart ${index + 1}`).join('\n');
  await log.filter({hasText:'ready on port 3000'}).waitFor();
  assert.match(await tab.locator('.term-about').innerText(),/npm run dev[^]*Now: node server.js[^]*1 h 6 min/);
  await looks('output');
  await keepsAll('#docExtension-terminals');
  await print('server',lines(200));
  await log.filter({hasText:'GET /cart 200'}).waitFor();
  const fromEnd = () => log.evaluate(node => node.scrollHeight - node.scrollTop - node.clientHeight);
  assert.ok(await fromEnd() < 2,'the output follows its end');
  const latest = tab.getByRole('button',{name:'Follow the output again'}).or(tab.getByText('Jump to latest'));
  assert.ok(await latest.isHidden());
  await log.hover();
  await page.mouse.wheel(0,-600);
  await latest.waitFor();
  await print('server',lines(260));
  await log.filter({hasText:'GET /cart 260'}).waitFor();
  assert.ok(await fromEnd() > 600,'the output stays where the user reads');
  await shot('scrolled');
  await latest.click();
  assert.ok(await fromEnd() < 2);
  // A selection stays while the terminal prints.
  await log.evaluate(node => getSelection().selectAllChildren(node));
  await print('server','restarted\n');
  await page.waitForTimeout(1500);
  assert.match(await log.innerText(),/GET \/cart 260/);
  await log.evaluate(() => getSelection().removeAllRanges());
  await log.filter({hasText:'restarted'}).waitFor();

  // A stop that fails says why, and the terminal stays.
  const stop = tab.getByRole('button',{name:'Stop this terminal'});
  await page.evaluate(() => {window.stopFails = 'The machine does not answer'});
  await stop.click();
  const fault = tab.getByRole('alert');
  await fault.filter({hasText:'The machine does not answer'}).waitFor();
  assert.ok(await stop.isEnabled());
  await looks('fault');
  // Another terminal that fails for the same reason has a button of its own.
  await tab.getByRole('button',{name:'All terminals'}).click();
  await rows.filter({hasText:'npm test'}).click();
  assert.equal(await fault.count(),0);
  await stop.click();
  await fault.waitFor();
  await tab.getByRole('button',{name:'All terminals'}).click();
  await rows.first().click();
  await fault.waitFor();
  await page.evaluate(() => {window.stopFails = undefined});
  await fault.getByRole('button',{name:'Try again'}).click();
  await tab.getByText('Stopping…').waitFor();
  assert.ok(await stop.isDisabled());
  await tell(terminal('server',SERVER,{name:'dev-server',started:4000,ended:0}),runs('running','tests'));
  await tab.locator('.term-about').getByText(/^stopped · 1 h 6 min$/).waitFor();
  assert.ok(await stop.isHidden());
  assert.equal(await fault.count(),0);
  assert.deepEqual(await page.evaluate(() => stopped),['server','tests','server']);
  await shot('stopped');
  // The pressed button is gone, and Escape still goes back.
  await page.keyboard.press('Escape');
  await tab.locator('.view-row:focus',{hasText:'dev-server'}).waitFor();
  await page.keyboard.press('Enter');
  // Its last output came. It starts again, and the output goes on.
  await print('server','bye\n');
  await log.filter({hasText:'bye'}).waitFor();
  await tell(terminal('server',SERVER,{name:'dev-server',started:4000}),runs('running','server','tests'));
  await print('server','ready again\n');
  await log.filter({hasText:'ready again'}).waitFor();
  await tell(terminal('server',SERVER,{name:'dev-server',started:4000,ended:0}),runs('running','tests'));
  await stop.waitFor({state:'hidden'});

  // The step that started it, also when it is folded.
  const started = find('#chat .call',{hasText:'npm run dev'});
  await find('#chat .work-group > summary').click();
  await started.waitFor({state:'hidden'});
  await tab.getByRole('button',{name:'Show the step that started it'}).click();
  await started.waitFor();

  // Escape goes back to the list, to the row of the terminal.
  await log.click();
  await page.keyboard.press('Escape');
  await tab.locator('.view-row:focus',{hasText:'dev-server'}).waitFor();
  // The shell that runs the command is no news.
  await rows.filter({hasText:'npm test'}).click();
  await tab.locator('.term-about').getByText(/^far · 1 min$/).waitFor();
  assert.ok(await tab.getByText('Now:').isHidden());
  await tab.getByRole('button',{name:'All terminals'}).click();
  // The output of a terminal that is gone cannot come.
  await rows.filter({hasText:'npm run lint'}).click();
  await tab.getByText('The output does not come: The terminal is gone').waitFor();
  await tab.getByRole('button',{name:'All terminals'}).click();

  // The row goes with the last one.
  assert.match(await row.innerText(),/1 terminal\s*npm test/);
  await tell(terminal('tests','npm test',{machine:'far',started:80,ended:1,exit:0}),runs('idle'));
  await row.waitFor({state:'detached'});
  assert.match(await refusal(),/^\s*Hide\s*$/);
  assert.equal(await find('#tab-docExtension-terminals').innerText().then(words => words.trim()),'Terminals');

  // Off: nothing is left.
  await tell(terminal('server','npm start',{started:1}),runs('idle','server'));
  await row.waitFor();
  await find('body').evaluate(() => window.demo.openSettings('extensions'));
  await find('[data-extension=terminals]').uncheck();
  await find('body').evaluate(() => window.demo.pages.close());
  await row.waitFor({state:'detached'});
  assert.equal(await tab.count(),0);
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The chat shows the terminals of its agent, their output, and stops one.');
})().catch(async error => {
  console.error(error);
  await failed?.();
  process.exit(1);
});
