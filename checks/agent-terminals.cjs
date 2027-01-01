// The terminals that an agent runs in the background: the row above the message field, the tab with the
// screens, tabs of their own, what the user types there, Stop and the settings.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const {reload} = require('./lib/native.cjs');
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
  const app = appOf(page),find = (selector, options) => app.locator(selector,options);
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
  const print = (id, text) => page.evaluate(([id,text]) => window.print(id,text),[id,text]);

  await openWithDisks(page,{disks:{'':createDisk(SHOP,{'readme.md':'# Shop'})},reply:'The shop runs.'});
  await openChat(page,{title:'Shop',session:'shop',folder:SHOP});
  await find('#chat .reply').first().waitFor();
  const row = find('.term-call'),tab = find('#docExtension-terminals'),names = tab.locator('.term-names');
  assert.equal(await row.count(),0,'nothing runs');

  // The row stands there while something runs. A command that the agent waits for does not count.
  await print('server','ready on port 3000\r\n');
  await print('tests','\x1b[32mall green\x1b[0m\r\n');
  await tell(
    {sessionUpdate:'tool_call_update',toolCallId:'call-server',title:'npm run dev',kind:'execute',status:'completed'},
    terminal('server',SERVER,{name:'dev-server',program:'node server.js',started:4000}),
    terminal('tests','npm test',{machine:'far',started:70}),
    terminal('lint','npm run lint',{started:900,ended:840,exit:1}),
    terminal('types','tsc',{started:900,ended:830,exit:0}),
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

  // The tab has the names of those that run, and a menu with those that ended.
  await row.click();
  const pane = find('.term-pane:visible'),screen = pane.locator('.term-screen'),foot = pane.locator('.term-foot');
  const printed = (place, text) => place.locator('.term-row').filter({hasText:text}).first().waitFor();
  const keys = () => page.evaluate(() => window.keys.splice(0));
  const typed = async (...wanted) => {
    await page.waitForFunction(count => window.keys.length >= count,wanted.length).catch(() => {});
    assert.deepEqual(await keys(),wanted);
  };
  const textsOf = place => place.allInnerTexts().then(all => all.map(text => text.trim()));
  const barTabs = () => textsOf(find('.pane-tab:visible'));
  await printed(screen,'ready on port 3000');
  assert.deepEqual(await textsOf(names.getByRole('tab')),['dev-server','npm test']);
  assert.ok((await barTabs()).includes('Terminals 2'),String(await barTabs()));
  // The command of the agent is the first line, and the output begins below it.
  const command = screen.locator('.term-command');
  assert.equal(await command.textContent(),'npm run dev -- --port 3000 --host 0.0.0.0 --strict-port --open=false');
  assert.ok((await command.boundingBox()).y < (await screen.locator('.wterm').boundingBox()).y);
  const lettersOf = place => place.evaluate(node => { const {fontFamily,fontSize} = getComputedStyle(node); return fontFamily + ' ' + fontSize; });
  assert.equal(await lettersOf(command),await lettersOf(screen.locator('.wterm')));
  assert.match(await foot.innerText(),/^1 h 6 min/);
  // The line is painted again each second. It is red only after a failure.
  for (let times = 0; times < 5; times++) {
    assert.ok(!await foot.evaluate(node => node.classList.contains('failed')),'the line is red without a failure');
    await page.waitForTimeout(400);
  }
  await looks('screen');
  await keepsAll('#docExtension-terminals');

  // The keys go to the program at once, also those of the chat. The agent will learn of it.
  await page.keyboard.type('hi');
  for (const key of ['Enter','ArrowUp','Escape','Control+f','Control+c']) await page.keyboard.press(key);
  await typed(...['h','i','\r','\x1b[A','\x1b','\x06','\x03'].map(key => ['server',key]));
  // It begins as an answer of the screen does, but it is a key.
  await page.keyboard.press('Alt+Shift+P');
  await typed(['server','\x1bP']);
  await foot.getByText('You typed here, the agent will know').waitFor();
  assert.ok(await screen.isVisible(),'Escape belongs to the program');
  // An answer of the screen itself is not the hand of the user.
  await names.getByRole('tab',{name:'npm test'}).click();
  await printed(screen,'all green');
  await print('tests','\x1b[6n\x1b[c');
  await foot.getByText(/^far · 1 min$/).waitFor();
  assert.deepEqual(await keys(),[]);
  // The core tells the program about the focus, and not the screen.
  // The page sends the news after the focus moved, so wait for it.
  const focusUntil = async wanted => {
    await page.waitForFunction(last => JSON.stringify(window.focusNews.at(-1)) === last,JSON.stringify(wanted)).catch(() => {});
    return page.evaluate(() => window.focusNews.splice(0));
  };
  assert.deepEqual((await focusUntil(['tests',true])).at(-1),['tests',true]);
  await print('tests','\x1b[?1004h');
  // F6 goes to the names and back, and the arrows go through them.
  await page.keyboard.press('F6');
  await names.locator('[aria-selected=true]:focus').waitFor();
  assert.deepEqual(await focusUntil(['tests',false]),[['tests',false]]);
  await page.keyboard.press('ArrowLeft');
  await names.locator(':focus',{hasText:'dev-server'}).waitFor();
  await page.keyboard.press('F6');
  await page.keyboard.type('x');
  await typed(['server','x']);
  assert.deepEqual(await focusUntil(['server',true]),[['server',true]]);

  // The next message tells it once, and only that. What the user typed stays out of it.
  const field = find('#input,.composer [contenteditable=true]').first();
  await field.click();
  await page.keyboard.type('Go on');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.prompts.length === 1);
  const sent = await page.evaluate(() => window.prompts);
  assert.equal(sent.length,1);
  assert.match(sent[0],/Go on/);
  assert.match(sent[0],/I typed in your terminal "dev-server" \(server\)\. Read the output before you go on there\./);
  await foot.getByText(/^1 h \d+ min$/).waitFor();
  await field.click();
  await page.keyboard.type('And now');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.prompts.length === 2);
  assert.doesNotMatch(await page.evaluate(() => window.prompts[1]),/I typed/);

  // The output follows its end, until the user scrolls up.
  const lines = (from, count) => Array.from({length:count},(_,index) => `GET /cart ${from + index}\r\n`).join('');
  await print('server',lines(1,200));
  await printed(screen,'GET /cart 200');
  const host = screen.locator('.wterm'),fromEnd = () => host.evaluate(node => node.scrollHeight - node.scrollTop - node.clientHeight);
  const latest = screen.getByRole('button',{name:'Jump to latest'});
  await page.waitForTimeout(200);
  assert.ok(await fromEnd() < 24,'the output follows its end');
  assert.ok(await latest.isHidden());
  await host.hover();
  await page.mouse.wheel(0,-600);
  await latest.waitFor();
  await print('server',lines(201,60));
  await page.waitForTimeout(300);
  assert.ok(await fromEnd() > 600,'the output stays where the user reads');
  await latest.click();
  await page.waitForTimeout(200);
  assert.ok(await fromEnd() < 24);

  // The connection breaks. The screen comes back once, and no key of the time between.
  await page.evaluate(() => breakTerminals(true));
  await foot.getByText('No connection. Trying again…').waitFor();
  await looks('lost');
  await host.click();
  await page.keyboard.type('q');
  await page.evaluate(() => breakTerminals(false));
  await foot.getByText('No connection').waitFor({state:'detached'});
  await printed(screen,'GET /cart 260');
  assert.deepEqual(await keys(),[]);
  assert.equal((await host.innerText()).split('GET /cart 260').length,2,'the text stands there once');

  // A terminal in a tab of its own: with the button, with the menu and with a drag. Two stand side by side.
  await tab.getByRole('button',{name:'Open in a tab of its own'}).click();
  await find('.pane-tab',{hasText:'dev-server'}).waitFor();
  assert.deepEqual((await barTabs()).filter(name => /server|Terminals/.test(name)),['Terminals 1','dev-server']);
  await printed(screen,'GET /cart 260');
  await page.keyboard.type('y');
  await typed(['server','y']);
  // F6 leaves the terminal here too, and comes back.
  await page.keyboard.press('F6');
  await foot.locator('.icon-button:focus').first().waitFor();
  await page.keyboard.press('F6');
  await page.keyboard.type('y');
  await typed(['server','y']);
  await looks('own-tab');
  await find('.pane-tab',{hasText:'Terminals'}).click();
  const from = await names.getByRole('tab',{name:'npm test'}).boundingBox(),space = await find('.panel-tiles').boundingBox();
  const {length:before} = await page.evaluate(() => stopped);
  await page.mouse.move(from.x + 14,from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(space.x + space.width / 2,space.y + space.height * .8,{steps:4});
  await page.mouse.move(space.x + space.width / 2,space.y + space.height * .92,{steps:3});
  await find('.drop-preview:visible').waitFor();
  await page.mouse.up();
  await find('.pane-tab',{hasText:'npm test'}).waitFor();
  await page.waitForTimeout(300);
  await find('.pane-tab',{hasText:'dev-server'}).click();
  assert.equal(await pane.count(),2,'both terminals show');
  await printed(pane.filter({hasText:'npm run dev'}),'GET /cart 260');
  await printed(pane.filter({hasText:'npm test'}),'all green');
  assert.ok(!(await barTabs()).some(name => /^Terminals/.test(name)),'an empty tab goes');
  await looks('side-by-side');
  // To close a tab does not stop its terminal.
  const closeTab = name => find('.pane-tab',{hasText:name}).click({button:'middle'});
  await closeTab('npm test');
  await closeTab('dev-server');
  await row.click();
  await names.getByRole('tab',{name:'npm test'}).waitFor();
  assert.deepEqual(await textsOf(names.getByRole('tab')),['dev-server','npm test']);
  assert.equal((await page.evaluate(() => stopped)).length,before);
  await names.getByRole('tab',{name:'npm test'}).click({button:'right'});
  await find('.pop:visible').getByText('Open in a tab of its own').click();
  await find('.pane-tab',{hasText:'npm test'}).waitFor();
  await closeTab('npm test');
  await row.click();

  // A stop that fails says why, and the terminal stays.
  await names.getByRole('tab',{name:'dev-server'}).click();
  const stop = tab.getByRole('button',{name:'Stop this terminal'});
  await page.evaluate(() => {window.stopFails = 'The machine does not answer'});
  await stop.click();
  await foot.getByText('Not stopped: The machine does not answer').waitFor();
  assert.ok(await stop.isEnabled());
  await looks('fault');
  // The fault belongs to this terminal only.
  await names.getByRole('tab',{name:'npm test'}).click();
  await foot.getByText(/^far · \d+ min$/).waitFor();
  await names.getByRole('tab',{name:'dev-server'}).click();
  await page.evaluate(() => {window.stopFails = undefined});
  await foot.getByRole('button',{name:'Try again'}).click();
  await foot.getByText(/^Stopping…/).waitFor();
  assert.ok(await stop.isDisabled());
  await tell(terminal('server',SERVER,{name:'dev-server',started:4000,ended:0}),runs('running','tests'));
  await foot.getByText(/^stopped · 1 h \d+ min$/).waitFor();
  assert.ok(await stop.isHidden());
  assert.deepEqual(await page.evaluate(() => stopped),['server','server']);
  await printed(screen,'GET /cart 260');
  await host.click();
  await page.keyboard.type('z');
  assert.deepEqual(await keys(),[],'nobody types in a terminal that ended');
  await looks('stopped');

  // The step that started it. Its turn is folded.
  const started = find('#chat .call',{hasText:'npm run dev'});
  assert.ok(await started.isHidden());
  await tab.getByRole('button',{name:'Show the step that started it'}).click();
  await started.waitFor();

  // Ended ones: the menu shows each one, Clear takes one off, Clear ended the others.
  const ended = tab.getByRole('button',{name:/^Ended/}),menu = find('.pop:visible');
  assert.equal((await ended.innerText()).trim(),'Ended 3');
  await ended.click();
  await shot('ended');
  await menu.getByText('npm run lint').click();
  await foot.getByText(/^exit 1 · 1 min$/).waitFor();
  await printed(screen,'The output is gone.');
  await foot.getByRole('button',{name:'Clear'}).click();
  await ended.filter({hasText:'Ended 2'}).waitFor();
  await ended.click();
  await menu.getByText('Clear ended').click();
  await ended.waitFor({state:'hidden'});
  assert.deepEqual(await textsOf(names.getByRole('tab')),['npm test']);

  // One that the agent runs by itself, as those of Codex: only its output, as text.
  const say = text => tell({sessionUpdate:'terminal_output_chunk',terminalId:'own',data:Buffer.from(text).toString('base64')});
  await tell({sessionUpdate:'terminal_update',terminalId:'own',command:'make watch',capabilities:{cancel:{}}},runs('running','tests','own'));
  await say('from the agent\n');
  await names.getByRole('tab',{name:'make watch'}).click();
  await printed(screen,'from the agent');
  await foot.getByText(/^Read only/).waitFor();
  await host.click();
  await page.keyboard.type('z');
  assert.deepEqual(await keys(),[]);
  await say('one more\n');
  await printed(screen,'one more');
  // Tools and subagents run on in the background too. Only the agent knows which of them it can stop.
  const watch = {sessionUpdate:'tool_call_update',toolCallId:'watch',name:'watch_build',title:'Watch the build',kind:'other'};
  const list = [{type:'terminal',terminalId:'tests'},{type:'tool_call',toolCallId:'watch'},{type:'subagent',sessionId:'review'}];
  const works = (...items) => ({sessionUpdate:'state_update',state:'running',background:items});
  const output = text => ({type:'content',content:{type:'text',text}});
  await tell({...watch,status:'in_progress',content:[output('Step 1 passed')]},
    {sessionUpdate:'subagent_update',sessionId:'review',title:'Reviewer',description:'Reads the diff',capabilities:{cancel:{}}},works(...list));
  await names.getByRole('tab',{name:'Watch the build'}).click();
  await printed(screen,'Step 1 passed');
  assert.match(await row.innerText(),/3 in the background\s*npm test, Watch the build, Reviewer/);
  const halt = foot.getByRole('button',{name:'Stop',exact:true});
  assert.equal(await halt.count(),0,'the agent permits no stop');
  await tell({...watch,capabilities:{cancel:{}}},{sessionUpdate:'tool_call_content_chunk',toolCallId:'watch',content:output('Step 2 passed')});
  await printed(screen,'Step 2 passed');
  await halt.waitFor();
  assert.ok(await screen.locator('.term-command').isHidden(),'a tool without a command shows none');
  await looks('background');
  const {length:stops} = await page.evaluate(() => stopped);
  await halt.focus();
  await page.keyboard.press('Enter');
  await foot.getByText(/^Stopping…/).waitFor();
  await page.waitForFunction(stops => stopped.length > stops,stops);
  assert.deepEqual((await page.evaluate(() => stopped)).slice(stops),['watch']);
  await tell({...watch,status:'cancelled'},works(list[0],list[2]));
  await foot.getByText(/^stopped · /).waitFor();
  await foot.getByRole('button',{name:'Clear'}).click();
  await names.getByRole('tab',{name:'Reviewer'}).click();
  await halt.click();
  await page.waitForFunction(() => cancelled.length > 0);
  assert.deepEqual(await page.evaluate(() => cancelled),['review']);
  await tell(works(list[0]));
  await names.getByRole('tab',{name:'Reviewer'}).waitFor({state:'detached'});
  // With free room next to them all names show in full, also one that is only a little longer than a short one.
  await tell(terminal('final','node listen.mjs',{name:'listen-final'}),terminal('lantern','node listen.mjs',{name:'listen-lantern9'}),runs('running','tests','final','lantern'));
  await names.getByRole('tab',{name:'listen-lantern9'}).click();
  await names.getByRole('tab',{name:'listen-lantern9',selected:true}).waitFor();
  assert.deepEqual(await textsOf(names.getByRole('tab')),['npm test','listen-final','listen-lantern9']);
  assert.equal(await names.evaluate(row => row.scrollWidth - row.clientWidth),0,'the row scrolls next to free room');
  await shot('names');
  await tell(runs('running','tests'));

  // The settings are those of all chats and stay after a restart.
  const colorOf = () => screen.first().evaluate(node => getComputedStyle(node).backgroundColor);
  await names.getByRole('tab',{name:'npm test'}).click();
  // In the colors of the window it has the paper of the panels.
  assert.match(await screen.first().evaluate(node => getComputedStyle(node).backgroundImage),/^linear-gradient/);
  await find('body').evaluate(() => window.demo.openSettings('terminals-terminals'));
  await find('.term-sample').waitFor();
  await looks('settings');
  await find('#settings').getByRole('radio',{name:'After Take over'}).check();
  const size = find('.term-size input');
  await size.fill('16');
  await size.press('Enter');
  // The colors are a part of the theme of the window.
  await find('body').evaluate(() => window.demo.openSettings('themes'));
  await find('[data-theme-pick=terminals]').click();
  await menu.getByText('GitHub',{exact:true}).first().click();
  await find('[data-theme-action=apply]').click();
  await find('body').evaluate(() => window.demo.pages.close());
  assert.equal(await colorOf(),'rgb(255, 255, 255)');
  // Now a key needs Take over. The mouse over a program that follows it is no key.
  await print('tests','\x1b[?1003h\x1b[?1006h');
  await host.hover();
  await page.mouse.move(...await host.boundingBox().then(({x,y}) => [x + 40,y + 60]),{steps:4});
  assert.ok(!await foot.evaluate(node => node.classList.contains('refused')));
  await print('tests','\x1b[?1003l\x1b[?1006l');
  await host.click();
  await page.keyboard.type('z');
  assert.deepEqual(await keys(),[]);
  await foot.getByRole('button',{name:'Take over'}).click();
  await page.keyboard.type('z');
  await typed(['tests','z']);
  await foot.getByRole('button',{name:'Hand back'}).click();
  await page.keyboard.type('z');
  assert.deepEqual(await keys(),[]);

  await reload(page);
  await openChat(page,{title:'Shop',session:'shop',folder:SHOP});
  await find('#chat .reply').first().waitFor();
  await print('tests','all green\r\n');
  await tell(terminal('lint','npm run lint',{started:900,ended:840,exit:1}),terminal('tests','npm test',{machine:'far',started:80}),runs('running','tests'));
  await row.click();
  await printed(screen,'all green');
  assert.ok(await tab.getByRole('button',{name:/^Ended/}).isHidden(),'a cleared one does not come back');
  assert.equal(await colorOf(),'rgb(255, 255, 255)');
  assert.equal(await host.evaluate(node => getComputedStyle(node).fontSize),'16px');
  await foot.getByRole('button',{name:'Take over'}).waitFor();

  // The row goes with the last one.
  assert.match(await row.innerText(),/1 terminal\s*npm test/);
  await tell(terminal('tests','npm test',{machine:'far',started:80,ended:1,exit:0}),runs('idle'));
  await row.waitFor({state:'detached'});
  assert.match(await refusal(),/^\s*Hide\s*$/);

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
  console.log('The user works in the terminals of the agent, places them, stops them and clears them.');
})().catch(async error => {
  console.error(error);
  await failed?.();
  process.exit(1);
});
