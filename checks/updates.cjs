// An update that is ready shows a button in the caption. It asks before a restart that loses something. The settings
// show the state of the updates, also without the host of the agents.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative} = require('./lib/native.cjs');

const errors = [];
async function newPage(browser, width) {
  const page = await browser.newPage({viewport:{width,height:800}});
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  return page;
}
const button = page => page.locator('#updateButton');
const boxOf = locator => locator.evaluate(element => element.getBoundingClientRect().toJSON());
const colorOf = locator => locator.evaluate(element => getComputedStyle(element).color);
const openUpdates = async (page, app) => {
  await page.keyboard.press('Control+,');
  // The sidebar has the sections. In a narrow window it is closed, and the settings have them.
  const narrow = page.viewportSize().width < 960;
  await app.locator(narrow ? '#settings [data-section=updates]' : '#sections [data-section=updates]').click();
  await app.locator('.settings-page h2',{hasText:'Updates'}).waitFor();
};

const INSTALLED = {version:'0.1.7',commit:'aaaaaaaaaaaa',checkedAt:'2026-12-26T09:00:00Z',work:null,ready:null,error:null};
const READY = {version:'0.1.8',commit:'bbbbbbbbbbbb'};

// The app plays its part: the page only shows what it tells and sends what the user asks.
async function checkApp(browser) {
  const page = await newPage(browser,1280),app = appOf(page);
  await openNative(page);
  const tell = state => page.evaluate(state => fromApp({type:'update',...state}),{...INSTALLED,...state});
  const asked = () => page.evaluate(() => messages.filter(({type}) => type === 'update').map(({type,...request}) => request));
  await app.locator('#chat').waitFor({state:'attached'});
  assert.equal(await button(page).isVisible(),false);

  await tell({});
  assert.equal(await button(page).isVisible(),false,'a button without an update');
  await tell({ready:READY});
  await button(page).waitFor();
  assert.match(await button(page).getAttribute('title'),/0\.1\.8/);
  const minimize = page.locator('#minimize').filter({visible:true});
  assert.ok((await boxOf(button(page))).right <= (await boxOf(minimize)).left + .5,'the button covers the window buttons');

  // The app refuses the first request with what is lost, and gets a confirmed one only after the answer.
  await button(page).click();
  assert.equal(await button(page).isDisabled(),true);
  const dialog = page.locator('dialog[open]');
  const refuse = losses => page.evaluate(losses => fromApp({type:'update_losses',losses}),losses);
  await refuse(['<b>Codex</b> stops']);
  assert.deepEqual(await dialog.locator('li').allTextContents(),['<b>Codex</b> stops']);
  await page.keyboard.press('Escape');
  assert.equal(await dialog.count(),0);
  assert.equal(await button(page).isEnabled(),true);
  await button(page).click();
  await refuse(['Codex stops']);
  await dialog.getByRole('button',{name:'Restart'}).click();
  assert.deepEqual(await asked(),[false,false,true].map(confirmed => ({do:'install',confirmed})));
  // The chat gets the keyboard back with the next frame. No user is that fast, but this check is.
  await app.locator('#input:focus').waitFor();

  // The settings of the updates open while the host of the agents does not answer.
  await tell({});
  await openUpdates(page,app);
  const settings = app.locator('.settings-page');
  await tell({ready:READY});
  await button(page).click();
  await refuse(['Codex stops']);
  await page.keyboard.press('Escape');
  assert.equal(await dialog.count(),0);
  assert.equal(await settings.isVisible(),true,'Escape in the question closed the settings too');
  await tell({error:'The new build failed: no space'});
  const fact = name => settings.locator(`[data-fact=${name}]`).innerText();
  assert.equal(await fact('installed'),'0.1.7 (aaaaaaa)');
  assert.equal(await fact('ready'),'None');
  assert.equal(await settings.getByRole('alert').innerText(),'The new build failed: no space');
  assert.notEqual(await colorOf(settings.getByRole('alert')),await colorOf(settings.locator('p').first()),'The error looks like plain text');
  assert.equal(await settings.locator('[data-do=install]').isDisabled(),true);
  await settings.locator('[data-do=check]').click();
  assert.match(await settings.getByRole('status').innerText(),/Looking for/);
  assert.equal(await settings.getByRole('alert').isVisible(),false);
  assert.deepEqual((await asked()).at(-1),{do:'check'});
  await tell({ready:READY});
  assert.equal(await fact('ready'),'0.1.8 (bbbbbbb)');
  await settings.locator('[data-do=install]').click();
  assert.deepEqual((await asked()).at(-1),{do:'install',confirmed:false});

  // A new interface needs no restart, and the words say so.
  await tell({ready:{version:'',commit:'cccccccccccc',isPage:true}});
  assert.equal(await fact('ready'),'New interface (ccccccc)');
  assert.equal(await settings.locator('[data-do=install]').innerText(),'Update');
  assert.match(await button(page).getAttribute('title'),/new interface.*agents work on/i);
  await button(page).click();
  assert.equal(await button(page).innerText(),'Updating…');
  const error = 'Circus could not check all windows. Try Update again.';
  await tell({ready:{version:'',commit:'cccccccccccc',isPage:true},deferred:true,error});
  await app.locator('#toast',{hasText:error}).waitFor();
  assert.equal(await dialog.count(),0);
  assert.equal(await settings.getByRole('alert').innerText(),error);
  assert.equal(await button(page).isEnabled(),true);
  await button(page).press('Enter');
  await refuse(['Files are lost']);
  assert.match(await dialog.innerText(),/Update Circus now\?/);
  assert.doesNotMatch(await dialog.innerText(),/restart/i);
  // A new warning can arrive before the first dialog gets its close event.
  await dialog.evaluate(async element => {
    const closed = new Promise(done => element.addEventListener('close',() => done(),{once:true}));
    element.querySelector('.actions button:last-child').click();
    await fromApp({type:'update_losses',losses:['A different draft']});
    await closed;
  });
  assert.deepEqual(await page.evaluate(() => runner.updates.state().losses),['A different draft']);
  assert.equal(await dialog.locator('li').innerText(),'A different draft');
  await dialog.getByRole('button',{name:'Update'}).click();
  assert.deepEqual((await asked()).at(-1),{do:'install',confirmed:true});
  await page.close();
}

// The sample of the browser finds an update and installs it. Nothing in the header lies below the button.
async function checkSample(browser, width) {
  const page = await newPage(browser,width),app = appOf(page);
  await page.goto(pathToFileURL('prototype.html').href+'#projects');
  await app.locator('#chat').waitFor({state:'attached'});
  await openUpdates(page,app);
  await app.locator('[data-do=check]').click();
  await button(page).waitFor();
  await page.keyboard.press('Escape');
  const plate = await boxOf(button(page));
  const covered = await app.locator('.pane-head:visible button:visible').evaluateAll((buttons,{left,right}) => buttons.filter(button => {
    const box = button.getBoundingClientRect(),frame = window.frameElement?.getBoundingClientRect().left ?? 0;
    return box.top < 43 && box.left + frame < right - .5 && box.right + frame > left + .5;
  }).map(button => button.id),plate);
  assert.deepEqual(covered,[],`at ${width}px the button covers the header`);
  assert.equal(await button(page).innerText(),width < 960 ? '' : 'Update');
  if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/update-${width}.png`});
  await button(page).click();
  assert.match(await page.locator('dialog[open] li').innerText(),/Website.*logo\.svg/);
  if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/update-${width}-losses.png`});
  await page.locator('dialog[open]').getByRole('button',{name:'Restart'}).click();
  await button(page).waitFor({state:'hidden'});
  await openUpdates(page,app);
  assert.match(await app.locator('.settings-page [role=status]').innerText(),/up to date/);
  if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/update-${width}-settings.png`});
  await page.close();
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    await checkApp(browser);
    for (const width of [1280,600,360]) await checkSample(browser,width);
    assert.deepEqual(errors,[]);
    console.log('An update shows its button, asks before it loses something, and has its state in the settings.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
