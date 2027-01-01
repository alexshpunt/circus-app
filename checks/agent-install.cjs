// The first start on a computer without an agent: the dialog, the installation in terminals of the core, and Settings → All agents.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks} = require('./lib/disk-app.cjs');
const {reload} = require('./lib/native.cjs');

const NONE = ['claude','codex','pi','opencode'].map(id => ({id,program:null,version:null,command:`get ${id} | sh`}));
const QUESTION = 'Pi needs Node.js. Install it now? [Y/n]';
const shots = process.env.SHOTS;

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH}),errors = [];
  async function open(installs, size = {width:1180,height:760}) {
    const page = await browser.newPage({viewport:size,reducedMotion:'reduce'});
    page.setDefaultTimeout(15000);
    page.on('pageerror',error => errors.push(error.stack));
    await page.addInitScript(first => {window.installs = JSON.parse(sessionStorage.getItem('installs')) ?? first},installs);
    await openWithDisks(page,{disks:{'':createDisk('/home/ada/shop',{})},reply:'Yes.',start:{id:1,kept:[1]}});
    const app = appOf(page),dialog = app.locator('.setup-dialog');
    const set = next => page.evaluate(next => {
      window.installs = next;
      sessionStorage.setItem('installs',JSON.stringify(next));
    },next);
    const running = () => page.evaluate(() => (JSON.parse(sessionStorage.getItem('shells')) ?? []).map(({id,chat}) => ({id,chat})));
    // Waits for the terminal of this agent.
    async function terminalOf(agent) {
      for (let tries = 0; tries < 100; tries++) {
        const found = (await running()).find(({chat}) => chat === 'install:' + agent);
        if (found) return found.id;
        await page.waitForTimeout(50);
      }
      throw new Error(`No installation of ${agent}`);
    }
    return {page,app,dialog,set,running,terminalOf,
      print:(id, text) => page.evaluate(([id,text]) => window.print(id,text),[id,text]),
      end:id => page.evaluate(terminal => window.playApp({op:'finish_shell',terminal}),id),
      row:id => app.locator(`[data-row="${id}"]:visible`),
      shot:name => shots && page.screenshot({path:`${shots}/install-${name}.png`})};
  }
  const has = (...ids) => ({list:NONE.map(agent => ids.includes(agent.id) ? {...agent,program:'/bin/' + agent.id,version:'1.2.3'} : agent)});

  // A computer with an agent, an older core and a search that fails open nothing.
  for (const installs of [has('claude'),{},{fails:'The disk is full'}]) {
    const {page,app,dialog} = await open(installs);
    await app.locator('#input').waitFor();
    await page.waitForTimeout(700);
    assert.equal(await dialog.isVisible(),false);
    assert.equal(await app.locator('.setup-hint').isVisible(),false);
    // Without an answer the settings say why, and no button does nothing.
    if (!installs.list) {
      await app.locator('body').press('Control+Comma');
      const reason = installs.fails ?? 'This computer needs a newer Circus Core.';
      await app.locator('.setup-search:visible',{hasText:`Circus cannot look for the agents: ${reason}`}).waitFor();
      assert.equal(await app.locator('[data-row]:visible').count(),0);
    }
    await page.close();
  }

  // Two installations stand in a row. The question of an installer comes to the user, and that to start the agent does not.
  const first = await open({list:NONE}),{page,dialog,row} = first;
  await dialog.waitFor({timeout:4000}).catch(async error => {
    console.log(await page.evaluate(() => JSON.stringify([window.installs,window.runner?.agentSetup?.search(),window.runner?.agentSetup?.reason(),window.runner?.agentSetup?.list(),Object.keys(localStorage)])),await first.app.locator('body').getAttribute('class'));
    throw error;
  });
  await first.shot('first');
  assert.equal(await dialog.getByRole('button',{name:'Start a chat'}).isDisabled(),true);
  await row('pi').getByRole('button',{name:'Install'}).click();
  // The clock of a running installation takes no press away, also not a long one.
  const held = async (id, name) => {
    await row(id).getByRole('button',{name}).hover();
    await page.mouse.down();
    await page.waitForTimeout(1300);
    await page.mouse.up();
  };
  await row('pi').getByText('Installing 0:0').waitFor();
  await held('codex','Install');
  await row('codex').getByText('Waiting').waitFor();
  const pi = await first.terminalOf('pi');
  // The menu of its installer takes one key, and the core can add a line of its own.
  await first.print(pi,'Choose an action:\n\n  y    Install Pi (default)\n  n    Do nothing\n[circus] incomplete: older output may be missing');
  await page.waitForFunction(() => window.keys.some(([,data]) => data === 'y'));
  await first.print(pi,`\nWill install Pi.\n${QUESTION}`);
  await row('pi').getByText('Needs your answer').waitFor();
  await dialog.locator('.setup-question').getByText(QUESTION).waitFor();
  await first.shot('question');
  await dialog.locator('[data-answer]').fill('y');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.keys.some(([,data]) => data === 'y\r'));
  await first.print(pi,' y\nPi 1.2.3 installed\nStart pi now? [Y/n]: ');
  await page.waitForFunction(() => window.keys.some(([,data]) => data === 'n\r'));
  await first.set(has('pi'));
  await first.end(pi);
  await row('pi').getByText('Installed · 1.2.3').waitFor();

  // The next one begins by itself. Its command ends without the agent, and the row says why.
  const codex = await first.terminalOf('codex');
  await first.print(codex,'curl: (6) Could not resolve host');
  await first.end(codex);
  await row('codex').getByText('Failed: curl: (6) Could not resolve host').waitFor();
  // The log stays, so the user sees what the installer said.
  await dialog.locator('.setup-log.open section',{hasText:'Codex'}).getByText('curl: (6) Could not resolve host').waitFor();
  await first.shot('failed');
  await row('codex').getByRole('button',{name:'Try again'}).click();
  // The program can be there and not start.
  const second = await first.terminalOf('codex');
  await first.print(second,'Installed to /bin/codex');
  await first.set({list:has('pi','codex').list.map(agent => agent.id === 'codex' ? {...agent,version:null} : agent)});
  await first.end(second);
  await row('codex').getByText('Failed: the program does not start').waitFor();
  await dialog.locator('.setup-log.open section',{hasText:'Codex'}).getByText('Installed to /bin/codex').waitFor();
  await first.set(has('pi'));
  await row('codex').getByRole('button',{name:'Try again'}).click();
  await first.terminalOf('codex');
  await row('codex').getByRole('button',{name:'Cancel'}).click();
  await row('codex').getByRole('button',{name:'Install'}).waitFor();
  // The row changes first, and the host takes the terminal away after it.
  await page.waitForFunction(() => !JSON.parse(sessionStorage.getItem('shells')).length);
  await dialog.getByRole('button',{name:'Start a chat'}).click();
  await dialog.waitFor({state:'hidden'});
  // The menu has only what is there.
  await first.app.locator('#agent').click();
  assert.deepEqual((await first.app.locator('.pop:visible [role^=menuitem]').allInnerTexts()).map(text => text.trim().split('\n')[0]).filter(text => ['Claude Code','Codex','OpenCode'].includes(text)),[]);
  await page.close();

  // After Skip only the hint stays. An installation goes on when the window loads again.
  const next = await open({list:NONE});
  await next.dialog.getByRole('button',{name:'Skip'}).click();
  await next.app.locator('.setup-hint').waitFor();
  await next.shot('skipped');
  await reload(next.page);
  await next.app.locator('.setup-hint').waitFor();
  assert.equal(await next.dialog.isVisible(),false);
  await next.app.locator('.setup-hint button').click();
  await next.row('claude').getByRole('button',{name:'Install'}).click();
  const claude = await next.terminalOf('claude');
  await next.row('claude').getByText('Installing').waitFor();
  await next.shot('settings');
  await reload(next.page);
  await next.app.locator('.setup-hint button').click();
  await next.row('claude').getByText('Installing').waitFor();
  await next.set(has('claude'));
  await next.end(claude);
  await next.row('claude').getByText('Installed · 1.2.3').waitFor();
  await next.app.getByTitle('Settings of Claude Code').waitFor();
  await next.page.close();

  // The title and the buttons keep their height in low windows, and the question stays above its field.
  for (const width of [1100,460]) for (const height of [500,600,720]) {
    const low = await open({list:NONE},{width,height});
    await low.dialog.waitFor();
    await low.row('pi').getByRole('button',{name:'Install'}).click();
    await low.print(await low.terminalOf('pi'),`${'Pi Installer\n'.repeat(30)}${QUESTION}`);
    await low.dialog.locator('.setup-question').waitFor();
    await low.page.waitForTimeout(300);
    const faults = await low.dialog.evaluate(dialog => {
      const card = dialog.querySelector('.prompt'),log = dialog.querySelector('.setup-log').getBoundingClientRect(),box = selector => dialog.querySelector(selector).getBoundingClientRect();
      return [card.scrollHeight > card.clientHeight + 1 && 'the card scrolls',card.getBoundingClientRect().bottom > innerHeight && 'the card is cut',
        box('.setup-question span').top < log.top - 1 && 'no question',box('.setup-question input').bottom > log.bottom && 'no field',
        [...dialog.querySelectorAll('.setup-row')].some(row => row.offsetHeight !== 48) && 'a row changed'].filter(Boolean);
    });
    assert.deepEqual(faults,[],`${width}x${height}`);
    await low.page.close();
  }
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The installation of agents works.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
