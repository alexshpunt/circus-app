// Comments and drawings on a real web page. The page here is real and strict: its rules allow no style and no script
// but its own, and its script looks for the script of the app.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative} = require('./lib/native.cjs');
const {openView} = require('./lib/panel.cjs');
const hostSites = require('./lib/site-host.cjs');
const SHOP = 'https://shop.example/';
// It sends the user on, as a sign-in does. The next page comes from another process of the browser.
const MOVED = 'https://moved.example/';
// A script that never comes holds the page, but its text is there.
const SLOW = 'https://slow.example/';
const PAGE = `<!doctype html><title>Lantern Shop</title><style nonce="x">
  body {margin:0;font:16px/1.5 sans-serif;color:#222;background:#fff} main {width:560px;margin:0 auto;padding:24px}
  img {display:block;width:200px;height:120px;background:#e8b04a} .tall {height:1600px} button {padding:8px 16px}
</style><main><h1>Lantern Shop</h1><p id="lead">Every lantern is <b>made by hand</b> and tested for a week.</p>
<img alt="A brass lantern" src="/lantern.svg"><h2>Delivery</h2><p id="delivery">Orders before noon leave on the same day.</p>
<button>Buy now</button><div class="tall"></div><h2>Returns</h2><p id="returns">You can return a lantern in 30 days.</p></main>
<script nonce="x">
  window.seen = [];
  addEventListener('click',event => seen.push(event.target.localName));
  window.leaks = () => ['circus','startInside'].filter(name => name in window);
</script>`;

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const context = await browser.newContext({viewport:{width:1600,height:900}});
  await context.route(SHOP + '**',route => route.request().url().endsWith('.svg')
    ? route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120"><rect width="200" height="120" fill="#e8b04a"/><circle cx="100" cy="60" r="30" fill="#fff"/></svg>'})
    : route.fulfill({contentType:'text/html',body:PAGE,headers:{'content-security-policy':"default-src 'none'; img-src 'self'; style-src 'nonce-x'; script-src 'nonce-x'; require-trusted-types-for 'script'"}}));
  await context.route(MOVED + '**',route => route.fulfill({contentType:'text/html',body:`<title>Moved</title><script>location.replace('${SHOP}')</script>`}));
  await context.route(SLOW + '**',route => {
    if (route.request().url() === SLOW) route.fulfill({contentType:'text/html',body:'<!doctype html><title>Slow</title><p id="early">These words are here already.</p><script src="/never.js"></script><p>End</p>'});
  });
  const page = await context.newPage(),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.stack));
  const host = await hostSites(context,page),{sites,places} = host;
  await openNative(page,{pages:true});
  const app = appOf(page),at = selector => app.locator(selector),shown = selector => at('.browser:visible ' + selector);
  const thread = at('.review-thread:visible'),message = at('#composer .ProseMirror:visible, #input:visible').first();
  const tab = label => at('#paneTabs [aria-selected=true]').filter({hasText:label}).waitFor();
  const shot = async (name,site) => {
    if (!process.env.SHOTS) return;
    await page.screenshot({path:`${process.env.SHOTS}/site-${name}.png`});
    if (site) await host.look(site,{path:`${process.env.SHOTS}/site-${name}-page.png`});
  };
  async function until(what,ready) {
    for (let tries = 0; tries < 80; tries++) {
      if (await ready()) return;
      await page.waitForTimeout(50);
    }
    assert.fail(what);
  }
  // The marks are in a closed tree, so only a picture of the page shows them.
  const look = (site,clip) => host.look(site,{clip}).then(data => data.toString('base64'));
  const boxOf = (site,selector) => site.locator(selector).boundingBox();
  async function select(site,selector) {
    const box = await boxOf(site,selector);
    await site.mouse.move(box.x + 2,box.y + 12);
    await site.mouse.down();
    await site.mouse.move(box.x + 160,box.y + 12,{steps:5});
    await site.mouse.up();
  }
  await at('#projects').getByTitle('Open Backend',{exact:true}).click();
  await at('#chat .bubble').first().waitFor();
  await openView(app,'Browser');
  assert.ok(await shown('.inspect').isDisabled() && await shown('[data-tool=pen]').isDisabled(),'There is no page yet');
  await page.keyboard.type(SHOP);
  await page.keyboard.press('Enter');
  await tab('Lantern Shop');
  const site = sites.get(1).page;
  site.on('pageerror',error => errors.push('site: ' + error.stack));
  await until('The tools wait for the page',() => shown('.inspect').isEnabled());
  await until('The page has the size of its place',async () => (await site.viewportSize()).width === places.get(1).box.width);
  assert.deepEqual(await site.evaluate(() => leaks()),[],'The site sees the script of the app');

  const size = () => site.evaluate(() => [document.documentElement.scrollWidth,document.documentElement.scrollHeight]),empty = await size();

  // A selected text opens the menu next to it, and the comment marks the text in the page.
  const lead = await boxOf(site,'#lead'),clean = await look(site,lead);
  await select(site,'#lead');
  await thread.waitFor();
  const stage = await shown('.site-stage').boundingBox(),menu = await thread.boundingBox();
  assert.ok(Math.abs(menu.y - (stage.y + lead.y)) < 120,`The menu is away from the text: ${menu.y}`);
  await shot('menu',site);
  await thread.getByRole('button',{name:'Comment'}).click();
  await page.keyboard.type('Say how it is tested');
  await thread.getByRole('button',{name:'Add to draft'}).click();
  await thread.waitFor({state:'hidden'});
  assert.equal(await shown('.review-count').innerText(),'1');
  await until('The page has no mark',async () => await look(site,lead) !== clean);
  await shot('marked',site);

  // A press on the mark opens the comment again.
  await site.mouse.click(lead.x + 60,lead.y + 12);
  await thread.waitFor();
  assert.equal(await thread.locator('textarea').inputValue(),'Say how it is tested');
  await page.keyboard.press('Escape');
  await thread.waitFor({state:'hidden'});

  assert.deepEqual(await site.evaluate(() => [scrollX,scrollY]),[0,0],'The page moved for a mark that was in view');

  // A quote goes into the message with its text.
  await select(site,'#delivery');
  await thread.waitFor();
  await thread.locator('[data-act=quote]').click();
  assert.match(await message.innerText(),/Orders before noon/);

  // An element can be marked. The site does not get the press.
  const presses = (await site.evaluate(() => seen.length));
  await shown('.inspect').click();
  const image = await boxOf(site,'img');
  await site.mouse.move(image.x + 50,image.y + 50);
  await shot('pick',site);
  await site.mouse.click(image.x + 50,image.y + 50);
  await thread.waitFor();
  await thread.getByRole('button',{name:'Comment'}).click();
  await page.keyboard.type('Show it lit');
  await thread.getByRole('button',{name:'Add to draft'}).click();
  await thread.waitFor({state:'hidden'});
  assert.equal(await site.evaluate(() => seen.length),presses,'The press went through to the site');
  assert.equal(await shown('.review-count').innerText(),'2');

  // Reload keeps the marks, also far from the top after a jump.
  await shown('[data-go=reload]').click();
  await until('The marks are gone after a reload',async () => await look(site,lead) !== clean);

  // The pen draws on a picture of the page. The drawing goes back over the page.
  await shown('[data-tool=pen]').click();
  await shown('.site-picture').waitFor();
  await until('The page does not give way',() => places.get(1).covers.length === 1 && places.get(1).covers[0].width === places.get(1).box.width);
  const from = [stage.x + image.x + 20,stage.y + image.y + 140],spot = {x:image.x,y:image.y + 125,width:260,height:30};
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(from[0] + 180,from[1],{steps:6});
  await page.mouse.up();
  await thread.waitFor();
  await shot('drawn');
  await thread.getByRole('button',{name:'Comment'}).click();
  await page.keyboard.type('Move this up');
  await thread.getByRole('button',{name:'Add to draft'}).click();
  await thread.waitFor({state:'hidden'});
  // The wheel moves the page under the pen, and the drawing moves with it.
  let top = null;
  await until('There is no drawing',async () => top = await at('.browser:visible .hit').boundingBox());
  await page.mouse.move(stage.x + 100,stage.y + 300);
  await page.mouse.wheel(0,60);
  // The line is drawn again with each new picture, so it can be away for a moment.
  await until('The drawing does not follow the wheel',async () => Math.abs(top.y - ((await at('.browser:visible .hit').boundingBox())?.y ?? 0) - 60) < 2);
  assert.equal(await site.evaluate(() => scrollY),60);
  await page.mouse.wheel(0,-60);
  await until('The page does not scroll back',async () => await site.evaluate(() => scrollY) === 0);
  await shown('[data-tool=pen]').click();
  await until('The real page does not come back',() => places.get(1).covers.length === 0);
  await shot('mirror',site);
  assert.deepEqual(await size(),empty,'The marks make the page larger');
  const drawn = await look(site,spot);
  await site.evaluate(() => {document.querySelector('h2').textContent = 'Delivery and pickup';});
  await until('A drawing stays over other content',async () => await look(site,spot) !== drawn);
  await shot('changed',site);

  // The comments outlive the tab.
  await at('#paneTabs [aria-selected=true]').press('Delete');
  assert.equal(await at('.browser').count(),0);
  await at('.annotations [data-click=toggle]').click();
  await shot('draft');
  await at('.annotations .jump-note').filter({hasText:'Show it lit'}).click();
  await tab('Lantern Shop');
  await thread.waitFor();
  assert.equal(await thread.locator('textarea').inputValue(),'Show it lit');
  await until('The mark is not in the new tab',async () => await look(sites.get(2).page,lead) !== clean);
  await shot('again',sites.get(2).page);

  // The tools come without a press in the page, also after a page that only leads to another one.
  await page.keyboard.press('Escape');
  const visit = async url => {
    await shown('.address').fill(url);
    await page.keyboard.press('Enter');
  };
  const second = sites.get(2).page;
  for (let i = 0; i < 6; i++) {
    const arrived = second.waitForEvent('framenavigated',frame => frame.url() === SHOP);
    await visit(MOVED + i);
    await arrived;
    await second.locator('#returns').waitFor();
    await until('There are no tools after a redirect',() => shown('.inspect').isEnabled());
    await select(second,'#delivery');
    await thread.waitFor();
    await page.keyboard.press('Escape');
    await thread.waitFor({state:'hidden'});
  }
  // They do not wait for the scripts of the page.
  await visit(SLOW);
  await second.locator('#early').waitFor();
  await until('The tools wait for a script of the page',() => shown('.inspect').isEnabled());
  await select(second,'#early');
  await thread.waitFor();

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('A real page takes comments, quotes and drawings, and keeps them after a reload.');
})().catch(error => {console.error(error);process.exit(1)});
