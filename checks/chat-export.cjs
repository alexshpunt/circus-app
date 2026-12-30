// The export of a chat with an agent: the whole conversation goes into the folder for downloads, also the part that is not loaded.
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');

const SHOP = '/home/ada/shop',shots = process.env.SHOTS;
const talk = Array.from({length:60},(_,n) => ({from_user:!(n % 2),text:n % 2 ? `Answer ${n}.` : `Message ${n}`}));

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1300,height:850},reducedMotion:'reduce'}),errors = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror',error => errors.push(error.stack));
  const app = appOf(page),find = selector => app.locator(selector);
  await openWithDisks(page,{disks:{'':createDisk(SHOP,{'plan.md':'# Plan'})},talks:{shop:talk},part:10});
  await openChat(page,{title:'Lamps: a plan',session:'shop',folder:SHOP});
  await find('#chat').getByText('Answer 59.').waitFor();
  assert.equal(await find('#chat').getByText('Message 0',{exact:true}).count(),0,'the first part is not loaded');

  async function openDialog() {
    await find('#chatOptions').click();
    await find('.chat-options').getByText('Export…',{exact:true}).click();
    await find('#dialog').getByText('Export session',{exact:true}).waitFor();
  }
  const save = async open => {
    await open();
    const [download] = await Promise.all([page.waitForEvent('download'),page.keyboard.press('Enter')]);
    await find('#toast').getByText('Saved ' + download.suggestedFilename()).waitFor();
    return {name:download.suggestedFilename(),text:readFileSync(await download.path(),'utf8')};
  };
  // Esc saves nothing.
  let downloads = 0;
  page.on('download',() => {downloads++});
  await openDialog();
  assert.equal(await find('#answer').inputValue(),'Lamps a plan.md');
  if (shots) await page.screenshot({path:`${shots}/chat-export.png`});
  await page.keyboard.press('Escape');
  await find('#dialog').waitFor({state:'hidden'});
  assert.equal(downloads,0);

  const {name,text} = await save(openDialog);
  assert.equal(name,'Lamps a plan.md');
  assert.deepEqual(text.match(/(?:Message|Answer) \d+/g),talk.map(({text}) => text.replace('.','')));
  assert.ok(text.startsWith('# Lamps: a plan\n\n## You'),text.slice(0,80));

  // The same from the commands, by the keys, with another name.
  const typed = await save(async () => {
    await page.keyboard.press('Control+Shift+P');
    await page.keyboard.type('Export Session');
    await page.keyboard.press('Enter');
    await find('#answer').fill('notes');
  });
  assert.equal(typed.name,'notes.md');
  assert.equal(typed.text,text);
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The export has the whole chat.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
