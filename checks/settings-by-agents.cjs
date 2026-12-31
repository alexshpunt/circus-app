// An agent changes a setting with `hc settings`: the window does it, the open page of the settings follows, and the chat has a row with Undo.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const {reload} = require('./lib/native.cjs');
const FOLDER = '/home/ada/shop';

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1200,height:800}}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  const shot = async name => {if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/settings-by-agents-${name}.png`})};
  const said = (from_user,text) => ({from_user,text,time:'2026-12-28T10:00:00Z'});
  await openWithDisks(page,{disks:{'':createDisk(FOLDER,{})},talks:{shop:[said(true,'Turn the archive off'),said(false,'I look at the settings.')]}});
  await openChat(page,{title:'Shop',session:'shop',folder:FOLDER});
  const app = appOf(page);
  await app.locator('#chat').getByText('I look at the settings.').waitFor();
  let count = 0;
  /** What the command does: a request in the history, and the answer of the window to it. */
  async function ask(data) {
    const id = `r${++count}`;
    await page.evaluate(data => window.addEntry('shop','settings-request',data),{id,...data});
    for (let tries = 0; tries < 60; tries++) {
      const answers = await page.evaluate(id => (JSON.parse(sessionStorage.getItem('entries'))?.shop ?? [])
        .filter(({customType,type,data}) => [customType,type].includes('settings-answer') && data.id === id).map(({data}) => data),id);
      if (answers.length) {
        assert.equal(answers.length,1);
        return answers[0];
      }
      await page.waitForTimeout(100);
    }
    assert.fail('no answer: ' + JSON.stringify(data));
  }
  const set = (name,value) => ask({action:'set',name,value}),valueOf = async name => (await ask({action:'list',name})).settings[0].value;
  const rows = app.locator('#chat .setting-change');

  const {settings} = await ask({action:'list'}),names = settings.map(({name}) => name);
  for (const name of ['archive','sidebar.helpers','ask.delete','text.width','summaries','terminals.size','extension.terminals']) assert.ok(names.includes(name),name);
  assert.ok(!names.includes('extension.settings'));
  assert.ok(!names.some(name => /private|read|password|key/.test(name)),names.join());
  assert.equal(await rows.count(),0,'a look at the settings has a row');

  // The page of the setting is open while the agent changes it.
  await page.keyboard.press('Control+,');
  const section = name => app.locator('#sections button').filter({hasText:new RegExp(`^\\s*${name}\\s*// An agent changes a setting with `hc settings`: the window does it, the open page of the settings follows, and the chat has a row with Undo.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const {reload} = require('./lib/native.cjs');
const FOLDER = '/home/ada/shop';

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1200,height:800}}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  const shot = async name => {if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/settings-by-agents-${name}.png`})};
  const said = (from_user,text) => ({from_user,text,time:'2026-12-28T10:00:00Z'});
  await openWithDisks(page,{disks:{'':createDisk(FOLDER,{})},talks:{shop:[said(true,'Turn the archive off'),said(false,'I look at the settings.')]}});
  await openChat(page,{title:'Shop',session:'shop',folder:FOLDER});
  const app = appOf(page);
  await app.locator('#chat').getByText('I look at the settings.').waitFor();
  let count = 0;
  /** What the command does: a request in the history, and the answer of the window to it. */
  async function ask(data) {
    const id = `r${++count}`;
    await page.evaluate(data => window.addEntry('shop','settings-request',data),{id,...data});
    for (let tries = 0; tries < 60; tries++) {
      const answers = await page.evaluate(id => (JSON.parse(sessionStorage.getItem('entries'))?.shop ?? [])
        .filter(({customType,type,data}) => [customType,type].includes('settings-answer') && data.id === id).map(({data}) => data),id);
      if (answers.length) {
        assert.equal(answers.length,1);
        return answers[0];
      }
      await page.waitForTimeout(100);
    }
    assert.fail('no answer: ' + JSON.stringify(data));
  }
  const set = (name,value) => ask({action:'set',name,value}),valueOf = async name => (await ask({action:'list',name})).settings[0].value;
  const rows = app.locator('#chat .setting-change');

  const {settings} = await ask({action:'list'}),names = settings.map(({name}) => name);
  for (const name of ['archive','sidebar.helpers','ask.delete','text.width','summaries','terminals.size','extension.terminals']) assert.ok(names.includes(name),name);
  assert.ok(!names.includes('extension.settings'));
  assert.ok(!names.some(name => /private|read|password|key/.test(name)),names.join());
  assert.equal(await rows.count(),0,'a look at the settings has a row');

  // The page of the setting is open while the agent changes it.
  await page.keyboard.press('Control+,');
  )});
  await section('Archive').click();
  const chosen = app.locator('#settings .example-choice.chosen');
  assert.equal(await chosen.getAttribute('title'),'Keep closed chats and projects');
  assert.deepEqual((await set('archive','off')).changed,{name:'archive',title:'Archive',from:'on',to:'off'});
  await app.locator('#settings .example-choice.chosen[title="Delete them at once"]').waitFor();
  await page.keyboard.press('Escape');
  await rows.filter({hasText:'Setting changed: Archive, on → off'}).waitFor();
  await shot('row');

  // Undo stays after a restart, and so does what it did.
  await reload(page);
  await rows.getByRole('button',{name:'Undo'}).click();
  await rows.filter({hasText:'Change undone: Archive, off → on'}).waitFor();
  assert.equal(await rows.getByRole('button').count(),0);
  assert.equal(await valueOf('archive'),'on');
  await reload(page);
  await rows.filter({hasText:'Change undone'}).waitFor();
  assert.equal(await valueOf('archive'),'on','the old request ran again');

  // No change has no row, and a wrong value tells the right ones.
  await set('archive','on');
  assert.match((await set('text.width','huge')).hint,/wide, medium, narrow/);
  assert.match((await set('extension.settings','off')).error,/Only the user/);
  assert.equal(await rows.count(),1);

  // The settings of an extension, of the workspace and of the host.
  for (const [name,value] of [['terminals.size','18'],['terminals.theme','dark'],['text.width','narrow'],['summaries','on'],['extension.emoji','off']]) {
    assert.equal((await set(name,value)).changed?.to,value,name);
    assert.equal(await valueOf(name),value,name);
  }
  assert.equal(await page.evaluate(() => JSON.parse(sessionStorage.getItem('settings')).summaries.enabled),true);
  await shot('rows');
  await page.keyboard.press('Control+,');
  await section('Terminals').click();
  assert.equal(await app.locator('#settings .number-field input').inputValue(),'18');
  await shot('terminals');
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('An agent changes settings: the window does it, the pages follow, and Undo takes it back.');
})().catch(error => {console.error(error);process.exit(1)});
