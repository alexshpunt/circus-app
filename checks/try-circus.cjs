// Run the tour from this checkout, or pass its public URL.
const {execFileSync} = require('node:child_process');
const {mkdtempSync,rmSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');

async function check(browser,url,viewport) {
  const page = await browser.newPage({viewport});
  console.log('Viewport:',viewport.width);
  const errors = [],requests = [];
  page.on('pageerror',error => {errors.push(error.message);console.error(error.message.slice(0,200))});
  page.on('console',message => {
    if (message.type() === 'error') console.error(message.text().slice(0,200));
  });
  await page.route('**/*',route => {
    const target = route.request().url();
    if (target === url || /^(blob|data):/.test(target)) return route.continue();
    requests.push(target);
    return route.abort();
  });
  await page.addInitScript(() => {
    if (window !== top) return;
    localStorage.setItem('neighbor','keep');
    sessionStorage.setItem('neighbor','keep');
  });
  await page.goto(url);
  const desktop = page.frameLocator('iframe'), chat = desktop.frameLocator('iframe:visible');
  await page.waitForFunction(() => document.getElementById('caption').textContent.startsWith('Pi'),null,{timeout:10000});
  const shot = async name => {
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/' + viewport.width + '-' + name + '.png'});
  };
  page.setDefaultTimeout(15000);
  try {
    await chat.locator('#chat .ask').waitFor();
    await shot('opening');
    await chat.getByText('I sent both requests',{exact:false}).first().waitFor({timeout:12000});
    await shot('helper');
    await chat.getByText(/Both requests pass/).first().waitFor({timeout:15000});
    await chat.locator('#docFiles .review-page').waitFor();
    await shot('code');
    console.log('Autoplay opened the helper, sent an answer and opened the file.');
    await page.locator('#restart').press('Enter');
    await chat.getByRole('radio',{name:/Lost receipt/}).click();
    await page.locator('#take').waitFor({state:'hidden'});
    await shot('choice');
    await chat.getByRole('button',{name:'Send answer'}).press('Enter');
    await chat.getByText(/The first charge went through/).first().waitFor();
    const input = chat.locator('#input');
    await input.fill('What about the test?');
    await input.press('Enter');
    await chat.getByText('Send two requests for order 42',{exact:false}).first().waitFor();
    await chat.locator('#chat a').filter({hasText:'src/bank.js'}).click();
    await chat.locator('#docFiles .review-page').waitFor();
    await shot('bank');
    assert.deepEqual(await page.evaluate(() => [localStorage.getItem('neighbor'),sessionStorage.getItem('neighbor')]),['keep','keep']);
    assert.deepEqual(requests,[]);
    assert.deepEqual(errors,[]);
    console.log('Manual choice opened the bank file. No external requests or storage loss.');
  } catch (error) {
    await shot('problem');
    for (const frame of page.frames()) console.error(await frame.locator('body').innerText({timeout:1000}).then(text => text.slice(0,500)).catch(() => 'No body'));
    throw error;
  } finally {await page.close()}
}
(async () => {
  const folder = mkdtempSync(join(tmpdir(),'try-circus-'));
  try {
    const path = join(folder,'index.html');
    if (!process.argv[2]) execFileSync(process.execPath,['demo/build.mjs',path]);
    const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
    try {
      const url = process.argv[2] ?? pathToFileURL(path).href;
      await check(browser,url,{width:390,height:780});
      await check(browser,url,{width:1200,height:800});
    } finally {await browser.close()}
  } finally {rmSync(folder,{recursive:true,force:true})}
})();
