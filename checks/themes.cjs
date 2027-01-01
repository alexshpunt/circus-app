// One isolated profile for a sample of each built-in look. No personal files or settings.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');

const {mkdtempSync,rmSync,readFileSync} = require('node:fs');
const {join} = require('node:path');
const {tmpdir} = require('node:os');

let context;
async function check(profile) {
  let page,app,shell,preview;
  const errors = [],url = pathToFileURL('prototype.html').href+'#projects';
  async function start() {
    await context?.close();
    context = await chromium.launchPersistentContext(profile,{executablePath:process.env.CHROMIUM_PATH,viewport:{width:1250,height:840}});
    page = context.pages()[0];
    page.setDefaultTimeout(5000);
    page.on('pageerror',error => {errors.push(error.message);console.error(error.message)});
    app = appOf(page);
    shell = page.locator('.shell');
    preview = app.locator('.theme-preview');
    await page.goto(url);
  }
  const shot = async name => {
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/themes-'+name+'.png'});
  };
  const button = key => app.locator('[data-theme-action='+key+']');
  const picker = key => app.locator('[data-theme-pick='+key+']');
  const open = async () => {
    await app.locator('#foot button').click();
    await app.locator('#sections button',{hasText:'Themes'}).click();
    await preview.waitFor();
  };
  async function pick(key,value) {
    await picker(key).click();
    await app.locator('.pop.show .pop-row',{hasText:value}).click();
  }
  async function verify(style,theme,palette) {
    const expected = [style,theme,palette];
    for (const root of [shell,app.locator('html')]) {
      assert.deepEqual(await root.evaluate(({dataset:d}) => [d.style,d.theme,d.palette]),expected);
    }
    const surface = root => root.evaluate(el => getComputedStyle(el).getPropertyValue('--bg'));
    assert.equal(await surface(shell),await surface(app.locator('html')));
  }
  const upload = content => app.locator('.settings-page input[type=file]').setInputFiles({
    name:'sample.json',mimeType:'application/json',buffer:Buffer.from(content)
  });
  await start();
  await app.locator('#projects').getByTitle(/^Open Website( · |$)/).click();
  await app.locator('#chat').getByText(/pricing page/).first().waitFor();
  await open();
  await verify('Circus','paper','Paper');
  await shot('default');
  assert.ok(await preview.locator('.in-chat').evaluate(el =>
    parseFloat(getComputedStyle(el).paddingLeft) > el.previousElementSibling.offsetLeft + el.previousElementSibling.offsetWidth));
  await picker('style').focus();
  for (const key of ['Enter','ArrowDown','Enter']) await page.keyboard.press(key);
  await preview.locator('.minimal-face').waitFor();
  await verify('Circus','paper','Paper');
  await button('cancel').click();
  assert.equal(await preview.getAttribute('data-style'),'Circus');
  await pick('palette','Mist');
  await app.locator('.theme-accent input[value=Teal]').click();
  for (const style of ['Circus','Minimal']) for (const mode of ['Light','Dark']) {
    await pick('style',style);
    await pick('mode',mode);
    if (style === 'Minimal' && mode === 'Dark') await app.locator('#themeName').fill('Harbor');
    await button('apply').click();
    await verify(style,mode === 'Dark' ? 'ink' : 'paper','Mist');
    assert.equal(await shell.evaluate(el => el.style.getPropertyValue('--accent')),'#188275');
    await picker('palette').click();
    await shot(style+'-'+mode);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await app.locator('#chat').waitFor();
    await shot(style+'-'+mode+'-chat');
    if (mode === 'Dark') {
      await require('./lib/panel.cjs').openView(app,'Files');
      await app.locator('#docFiles').waitFor();
      await shot(style+'-files');
      await page.keyboard.press('Control+j');
      await app.locator('#panelHeader').waitFor({state:'hidden'});
    }
    await open();
  }
  await button('default').click();
  await button('apply').click();
  await start();
  await open();
  await verify('Circus','paper','Paper');
  await pick('saved','Harbor');
  await button('apply').click();
  await start();
  await open();
  await verify('Minimal','ink','Mist');
  await page.setViewportSize({width:420,height:810});
  await upload('{"style":"Minimal","radius":-1}');
  await app.locator('.settings-page .settings-error:not(:empty)').waitFor();
  await verify('Minimal','ink','Mist');
  await upload('{"style":"Circus","radius":0,"mascots":"Minimal"}');
  await app.locator('.theme-preview[data-style=Circus] .minimal-face').waitFor();
  await button('apply').click();
  await verify('Circus','paper','Paper');
  assert.equal(await shell.getAttribute('data-mascots'),'Minimal');
  assert.equal(await picker('style').evaluate(el => getComputedStyle(el).borderRadius),'0px');
  assert.ok(await app.locator('.settings-page').evaluate(el => el.scrollWidth <= el.clientWidth));
  await shot('narrow');
  const download = page.waitForEvent('download');
  await button('export').click();
  const file = await download;
  assert.deepEqual(JSON.parse(readFileSync(await file.path(),'utf8')),{style:'Circus',radius:0,mascots:'Minimal'});
  await button('previous').click();
  await button('apply').click();
  await verify('Minimal','ink','Mist');
  await button('default').click();
  await button('apply').click();
  await verify('Circus','paper','Paper');
  assert.equal(await shell.getAttribute('data-mascots'),'Circus');
  assert.deepEqual(errors,[]);
  console.log('Both styles and modes, preview, saved choices, restart, file retry, export and restore.');
}

const profile = mkdtempSync(join(tmpdir(),'circus-themes-'));
check(profile).finally(async () => {
  try {await context?.close()} finally {rmSync(profile,{recursive:true,force:true})}
}).catch(error => {
  console.error(error);
  process.exit(1);
});
