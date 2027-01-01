// Settings → Export: the folder for the files that Circus saves. This check plays the app, which keeps the folder and opens
// the dialog of Windows.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative} = require('./lib/native.cjs');
const shots = process.env.SHOTS;

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const errors = [];
  const open = async start => {
    const page = await browser.newPage({viewport:{width:1300,height:850},reducedMotion:'reduce'});
    page.setDefaultTimeout(8000);
    page.on('pageerror',error => errors.push(error.stack));
    await page.addInitScript(() => {
      const downloads = 'C:\\Users\\ada\\Downloads';
      let chosen = null;
      window.choices = ['D:\\Exports',null,{error:'The folder dialog did not open'}];
      window.toHost = ({type,id,op,message}) => {
        if (type === 'agents' && message.op === 'join') queueMicrotask(() => window.fromApp({type:'agents',
          message:{op:'ready',agents:[{id:'pi',name:'Pi'}],home:'/home/ada',settings:{summaries:{agents:{}}}}}));
        if (type !== 'exportFolder') return;
        const choice = op === 'choose' ? window.choices.shift() : null;
        if (op === 'reset') chosen = null;
        if (typeof choice === 'string') chosen = choice;
        queueMicrotask(() => window.fromApp({type,id,...choice?.error ? {error:choice.error} : {result:{path:chosen ?? downloads,chosen:!!chosen}}}));
      };
    });
    await openNative(page,{id:21,agents:true,...start});
    await page.keyboard.press('Control+,');
    await appOf(page).locator('#sections').getByRole('button').first().waitFor();
    return page;
  };

  const page = await open({exportFolder:true}),app = appOf(page);
  await app.locator('#sections').getByRole('button',{name:'Export'}).click();
  const own = app.locator('.settings-page section,.settings-page').filter({has:page.locator('h2',{hasText:'Export'})}).last();
  const reset = own.getByRole('button',{name:'Use Downloads'}),choose = own.getByRole('button',{name:'Choose Folder…'});
  await own.getByText('C:\\Users\\ada\\Downloads').waitFor();
  assert.ok(await reset.isDisabled());
  if (shots) await page.screenshot({path:`${shots}/export-folder.png`});
  await choose.click();
  await own.getByText('D:\\Exports').waitFor();
  assert.ok(await reset.isEnabled());
  // A cancelled dialog and a failure keep the folder.
  await choose.focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => choices.length === 1);
  await choose.click();
  await own.getByText('The folder dialog did not open').waitFor();
  assert.equal(await own.locator('.export-path').innerText(),'D:\\Exports');
  await page.setViewportSize({width:420,height:700});
  if (shots) await page.screenshot({path:`${shots}/export-folder-narrow.png`});
  await reset.click();
  await own.getByText('C:\\Users\\ada\\Downloads').waitFor();
  assert.equal(await own.locator('.settings-error').textContent(),'');

  // An app of an earlier version, or a browser, always saves into its folder for downloads.
  const older = await open({});
  assert.equal(await appOf(older).locator('#sections').getByRole('button',{name:'Export'}).count(),0);

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The folder for exports passed.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
