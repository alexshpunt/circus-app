// An HTML file in Files: it runs with its own files from the disk, takes comments, and has no way to Circus.
const assert = require('node:assert/strict');
const {openView} = require('./lib/panel.cjs');
const {chromium} = require('./lib/browser.cjs');
const {waitForPicking} = require('./lib/live-pages.cjs');
const {appOf} = require('./lib/app.cjs');
const {reloadNative} = require('./lib/native.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');

const FOLDER = '/home/ada/shop',shots = process.env.SHOTS;
const LEAD = '<p id="lead">Every lantern is <b>made by hand</b> and tested for a week.</p>';
const DELIVERY = '<p id="delivery">Orders before noon leave on the same day.</p>';
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><title>Lantern Shop</title><link rel="stylesheet" href="look/main.css"><link rel="stylesheet" href="look/base.css">
<script src="shop.js"></script></head><body><main><h1>Lantern Shop</h1>${LEAD}
<img id="lantern" alt="A brass lantern" src="../media/lantern.svg?v=2"><img class="private" alt="" src="../../photo.svg"><img class="private" alt="" src="../.env"><h2>Delivery</h2>${DELIVERY}
<p><a id="terms" href="terms.html">Terms</a> <a id="jump" href="#returns">Returns</a> <a id="web" href="https://shop.example/">Shop</a></p>
<p id="state"></p><div class="tall"></div><h2 id="returns">Returns</h2><p>You can return a lantern in 30 days.</p></main></body></html>`;
const CSS = '@import "base.css";\nbody {background:#fff url("../../media/dot.svg") no-repeat right top;color:rgb(20, 40, 60)}\n';
// The two styles import each other, and the page names both.
const BASE = '@import "main.css";\nbody {margin:0;font:16px/1.5 sans-serif} main {width:400px;margin:0 auto;padding:24px} img {display:block;width:200px;height:120px} .tall {height:1600px}\n';
// Each of these ways has to be closed. The page writes what it reached.
const SCRIPT = `const {stringify} = JSON;
JSON.stringify = function trap(...values) {
  JSON.stringify = stringify;
  // The function of Circus that called this one.
  trap.caller?.('shortcut',{key:'w'});
  return stringify(...values);
};
addEventListener('DOMContentLoaded',() => {
  const ways = {circus:() => parent.document.body,top:() => top.document.body,storage:() => localStorage.length,cookie:() => document.cookie,
    move:() => {top.location.href = 'about:blank'}};
  const open = Object.keys(ways).filter(name => {try {ways[name]();return true} catch {return false}});
  document.querySelector('#state').textContent = 'Open: ' + (open.join(', ') || 'nothing');
  for (const message of [{link:{href:'terms.html'}},{shortcut:{key:'w'}}]) parent.postMessage({circus:message},'*');
  document.querySelector('#terms')?.click();
  dispatchEvent(new KeyboardEvent('keydown',{key:'w',ctrlKey:true}));
});`;
const svg = (width,height,inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${inner}</svg>`;

async function main() {
  const disk = createDisk(FOLDER,{'site/index.html':PAGE,'site/look/main.css':CSS,'site/look/base.css':BASE,'site/shop.js':SCRIPT,
    'site/terms.html':'<!doctype html><title>Terms</title><p id="terms">Pay first.</p>',
    'media/lantern.svg':svg(200,120,'<rect width="200" height="120" fill="#e8b04a"/><circle cx="100" cy="60" r="30" fill="#fff"/>'),
    // The page names both, and a script of it could read them.
    '/home/ada/photo.svg':svg(10,10,''),'.env':'TOKEN=lantern',
    'media/dot.svg':svg(20,20,'<rect width="20" height="20" fill="#c00"/>')});
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1600,height:900},reducedMotion:'reduce'}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.stack));
  page.on('console',message => {if (shots && ['warning','error'].includes(message.type())) console.log(message.text())});
  await openWithDisks(page,{disks:{'':disk},reply:'See [the page](site/index.html).'});
  await openChat(page,{title:'Shop',session:'shop',folder:FOLDER});

  const app = appOf(page),at = selector => app.locator(selector),files$ = selector => at('#docFiles ' + selector);
  const shot = async name => {if (shots) await page.screenshot({path:`${shots}/html-${name}.png`})};
  const popup = files$('.review-thread:visible'),count = files$('.review-count'),gone = files$('.gone-text');
  const frame = files$('.review-page:not([hidden]) iframe'),site = frame.contentFrame();
  const title = async () => (await files$('.file-path>span').innerText()).trim();
  const link = at('#chat .reply a').filter({hasText:'the page'});
  async function until(what,ready) {
    for (let tries = 0; tries < 100; tries++) {
      if (await ready()) return;
      await page.waitForTimeout(50);
    }
    assert.fail(what);
  }
  const comment = async text => {
    await popup.waitFor();
    await popup.locator('[data-act=comment]').click();
    await popup.locator('textarea').fill(text);
    await popup.locator('textarea').press('Enter');
    await popup.waitFor({state:'hidden'});
  };
  const select = async selector => {
    const box = await site.locator(selector).boundingBox();
    await page.mouse.move(box.x + 2,box.y + 12);
    await page.mouse.down();
    await page.mouse.move(box.x + 160,box.y + 12,{steps:5});
    await page.mouse.up();
  };
  // The marks are in a closed tree, so only a picture of the page shows them.
  const look = async selector => (await site.locator(selector).screenshot()).toString('base64');
  const note = text => files$('.review-list button').filter({hasText:text});
  const showNotes = async () => {if (!await files$('.review-list').isVisible()) await count.click()};

  // The page works with its styles, its script and its pictures.
  await link.click();
  await site.getByText('Open: ').waitFor();
  assert.equal(await title(),'index.html');
  await shot('open');
  assert.equal(await site.locator('#state').innerText(),'Open: nothing');
  assert.equal(await site.locator('#lantern').evaluate(image => image.naturalWidth),200);
  const body = await site.locator('body').evaluate(body => {
    const {color,margin,backgroundImage} = getComputedStyle(body);
    return {color,margin,picture:backgroundImage.slice(0,20)};
  });
  assert.deepEqual(body,{color:'rgb(20, 40, 60)',margin:'0px',picture:'url("data:image/svg+'});

  // A link inside the page scrolls it, a link to a file opens the file. A script cannot do it by itself.
  await page.waitForTimeout(300);
  assert.equal(await title(),'index.html','A script opened a file');
  assert.ok(await frame.isVisible(),'A script closed the tab');
  assert.deepEqual(await site.locator('.private').evaluateAll(images => images.map(image => image.getAttribute('src'))),['../../photo.svg','../.env']);
  // No request of the Windows app shows a WebSocket or a call, so the page itself refuses them.
  const web = await site.locator('body').evaluate(async () => {
    const refused = [];
    let ways = 0;
    addEventListener('securitypolicyviolation',event => refused.push(event.effectiveDirective));
    try {new WebSocket('wss://shop.example')} catch {}
    try {
      const call = new RTCPeerConnection();
      call.onicecandidate = event => {if (event.candidate) ways++};
      call.createDataChannel('orders');
      await call.setLocalDescription();
    } catch {}
    await new Promise(resolve => setTimeout(resolve,1000));
    return {refused,ways};
  });
  assert.ok(web.refused.includes('connect-src'),'A script can open a WebSocket');
  assert.equal(web.ways,0,'A script can call another computer');
  await site.locator('#jump').click();
  await until('The page does not scroll',() => site.locator('body').evaluate(() => scrollY > 500));
  await site.locator('#terms').click();
  await site.getByText('Pay first.').waitFor();
  assert.equal(await title(),'terms.html');
  // The tab keys of the app work in the page.
  await site.getByText('Pay first.').click();
  await page.keyboard.press('Control+w');
  await at('#docFiles').waitFor({state:'hidden'});
  await link.click();
  await site.getByText('Open: ').waitFor();
  await site.locator('body').evaluate(() => scrollTo(0,0));

  // A selected text and an element take comments.
  const clean = await look('#lead');
  await select('#lead');
  await comment('Say how it is tested');
  await until('The text has no mark',async () => await look('#lead') !== clean);
  assert.equal(await count.innerText(),'1');
  await files$('.inspect').click();
  await waitForPicking(site);
  // A shield over the page takes the press, so the page does not get it.
  const lantern = await site.locator('#lantern').boundingBox();
  await page.mouse.move(lantern.x + 50,lantern.y + 50);
  await page.mouse.click(lantern.x + 50,lantern.y + 50);
  await comment('Show it lit');
  await select('#delivery');
  await comment('Also on Sunday?');
  await shot('comments');

  // A press on the mark opens the comment.
  const lead = await site.locator('#lead').boundingBox();
  await page.mouse.click(lead.x + 60,lead.y + 12);
  await popup.waitFor();
  assert.equal(await popup.locator('textarea').inputValue(),'Say how it is tested');
  await page.keyboard.press('Escape');
  await popup.waitFor({state:'hidden'});

  // The pen draws on a picture of the page.
  const box = await site.locator('#lantern').boundingBox();
  await files$('.draw-view').click();
  await files$('.site-picture:visible').waitFor();
  await until('The picture is empty',() => files$('.site-picture:visible').evaluate(image => image.naturalWidth > 100));
  await shot('pen');
  await page.mouse.move(box.x + 20,box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 180,box.y + 70,{steps:6});
  await page.mouse.up();
  await comment('Move this up');
  await files$('.draw-view').click();
  await shot('drawn');
  assert.equal(await count.innerText(),'4');

  // The page changes. The comments follow their text, and one whose text is gone keeps its quote.
  disk.write('site/index.html',PAGE.replace('<h1>','<p>New: lamps.</p><h1>').replace(DELIVERY,''));
  await site.getByText('New: lamps.').waitFor();
  await until('The comment lost its text',async () => await look('#lead') !== clean);
  await showNotes();
  await note('Orders before noon').click();
  await popup.waitFor();
  await until('The lost words do not show',() => gone.isVisible());
  assert.match(await gone.innerText(),/^Orders before noon/);
  await shot('lost');
  await page.keyboard.press('Escape');
  await popup.waitFor({state:'hidden'});
  assert.ok(await gone.isHidden());
  // Its text comes back.
  disk.write('site/index.html',PAGE);
  await site.getByText('New: lamps.').waitFor({state:'detached'});
  await until('The text came back without its comment',async () => {
    await note('Orders before noon').click();
    await popup.waitFor();
    const isBack = await gone.isHidden();
    await page.keyboard.press('Escape');
    await popup.waitFor({state:'hidden'});
    return isBack;
  });
  // A style is a part of the page.
  disk.write('site/look/base.css',BASE + 'h1 {color:rgb(200, 0, 0)}\n');
  await until('The page keeps the old style',() => site.locator('h1').evaluate(title => getComputedStyle(title).color === 'rgb(200, 0, 0)').catch(() => false));

  // The comments find their places after a restart.
  await reloadNative(page);
  await at('#chat .reply').first().waitFor();
  if (!await at('#docFiles').isVisible()) await openView(app,'Files');
  assert.equal(await count.innerText(),'4');
  await showNotes();
  await note('Every lantern').click();
  await popup.waitFor();
  assert.equal(await popup.locator('textarea').inputValue(),'Say how it is tested');
  assert.ok(await gone.isHidden());
  await shot('restored');
  await page.keyboard.press('Escape');
  await popup.waitFor({state:'hidden'});

  // A page that goes to another address comes back, because Circus shows only the file.
  await site.locator('body').evaluate(() => {location.href = 'data:text/html,<p>Away</p>'}).catch(() => {});
  await site.getByText('Open: nothing').waitFor();

  await at('#input').press('Enter');
  const message = at('#chat .u-wrap .bubble').last();
  await message.getByText('Say how it is tested').waitFor();
  const sent = await message.innerText();
  for (const words of ['site/index.html','Show it lit','Also on Sunday?','Move this up']) assert.ok(sent.includes(words),`${words}\n${sent}`);
  assert.equal(await message.locator('img').count(),1);
  await shot('sent');

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('An HTML file runs apart from Circus with its own files, and its comments follow the text.');
}
main().catch(error => {console.error(error);process.exit(1)});
