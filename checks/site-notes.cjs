// Comments and drawings on a real web page. The page here is real and strict: its rules allow no style and no script
// but its own, and its script looks for the script of the app.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {waitForPicking} = require('./lib/live-pages.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative} = require('./lib/native.cjs');
const {openView} = require('./lib/panel.cjs');
const hostSites = require('./lib/site-host.cjs');
const SHOP = 'https://shop.example/';
// It sends the user on, as a sign-in does. The next page comes from another process of the browser.
const MOVED = 'https://moved.example/';
// A script that never comes holds the page, but its text is there.
const SLOW = 'https://slow.example/';
// All of it is a frame of another site, such as an editor of diagrams. Nothing outside sees what the frame shows.
const FRAMED = 'https://framed.example/',INNER = 'https://inner.example/';
// It is shorter than its place at first, and has a scrollbar only when it grows.
const GROWING = 'https://growing.example/';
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
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,ignoreDefaultArgs:['--hide-scrollbars']});
  const context = await browser.newContext({viewport:{width:1600,height:900}});
  await context.route(SHOP + '**',route => route.request().url().endsWith('.svg')
    ? route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120"><rect width="200" height="120" fill="#e8b04a"/><circle cx="100" cy="60" r="30" fill="#fff"/></svg>'})
    : route.fulfill({contentType:'text/html',body:PAGE,headers:{'content-security-policy':"default-src 'none'; img-src 'self'; style-src 'nonce-x'; script-src 'nonce-x'; require-trusted-types-for 'script'"}}));
  await context.route(MOVED + '**',route => route.fulfill({contentType:'text/html',body:`<title>Moved</title><script>location.replace('${SHOP}')</script>`}));
  await context.route(SLOW + '**',route => {
    if (route.request().url() === SLOW) route.fulfill({contentType:'text/html',body:'<!doctype html><title>Slow</title><p id="early">These words are here already.</p><script src="/never.js"></script><p>End</p>'});
  });
  await context.route(FRAMED + '**',route => route.fulfill({contentType:'text/html',body:`<!doctype html><title>Framed</title><style>html,body,iframe{margin:0;width:100%;height:100%;border:0;display:block;overflow:hidden}</style><iframe src="${INNER}"></iframe>`}));
  await context.route(INNER + '**',route => route.fulfill({contentType:'text/html',body:'<!doctype html><title>Inner</title><h1>Diagram</h1>'}));
  await context.route(GROWING + '**',route => route.fulfill({contentType:'text/html',body:'<!doctype html><title>Growing</title><style>body{margin:0}</style><p>Short</p><div id="more"></div>'}));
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
  await thread.getByRole('button',{name:'Comment',exact:true}).click();
  await page.keyboard.type('Say how it is tested');
  await thread.getByRole('button',{name:'Add annotation'}).click();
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
  await waitForPicking(site);
  const image = await boxOf(site,'img');
  await site.mouse.move(image.x + 50,image.y + 50);
  await shot('pick',site);
  await site.mouse.click(image.x + 50,image.y + 50);
  await thread.waitFor();
  await thread.getByRole('button',{name:'Comment',exact:true}).click();
  await page.keyboard.type('Show it lit');
  await thread.getByRole('button',{name:'Add annotation'}).click();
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
  await thread.getByRole('button',{name:'Comment',exact:true}).click();
  await page.keyboard.type('Move this up');
  await thread.getByRole('button',{name:'Add annotation'}).click();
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
  await page.keyboard.press('Escape');
  await thread.waitFor({state:'hidden'});

  // A page that grows gets a scrollbar at the right. The layer of the marks does not give it one at the bottom too.
  await visit(GROWING);
  await tab('Growing');
  await shown('[aria-busy=false]').first().waitFor();
  await until('The tools wait for the growing page',() => shown('.inspect').isEnabled());
  // After the choice of an element, the layer surely has the size of the short page.
  const plain = await look(second);
  await shown('.inspect').click();
  await second.mouse.move(20,20);
  await until('The element under the pointer has no mark',async () => await look(second) !== plain);
  await shown('.inspect').click();
  await until('The mark under the pointer stays',async () => await look(second) === plain);
  const bars = () => second.evaluate(() => {
    const {scrollWidth,scrollHeight,clientWidth,clientHeight} = document.documentElement;
    return {right:innerWidth - clientWidth,bottom:innerHeight - clientHeight,over:[scrollWidth - clientWidth,scrollHeight - clientHeight]};
  });
  const place = second.viewportSize(),none = {right:0,bottom:0,over:[0,0]};
  assert.deepEqual(await bars(),none,'The short page scrolls');
  await second.setViewportSize({width:place.width - 100,height:place.height - 100});
  assert.deepEqual(await bars(),none,'The marks make the page larger than a smaller place');
  await second.setViewportSize(place);
  await second.evaluate(() => {document.querySelector('#more').style.height = '3000px';});
  const grown = await bars();
  assert.ok(grown.right > 0,'The page has no scrollbar at the right, so the check proves nothing');
  assert.deepEqual([grown.bottom,grown.over[0]],[0,0],'The page has a scrollbar at the bottom');

  // A drawing goes from edge to edge of the grown page, also at its end.
  await second.evaluate(() => scrollTo(0,document.documentElement.scrollHeight));
  // The pen works at the place that the app knows.
  const end = await second.evaluate(() => scrollY);
  await until('The app does not follow the page to its end',async () => Math.abs(await shown('.site-page:visible').evaluate(sheet => sheet.scrollTop) - end) < 2);
  const width = place.width - grown.right,corner = 8;
  const corners = {left:{x:0,y:0,width:corner,height:corner},right:{x:width - corner,y:place.height - corner,width:corner,height:corner}};
  const blank = {left:await look(second,corners.left),right:await look(second,corners.right)};
  await shown('[data-tool=pen]').click();
  await shown('.site-page.drawing .site-picture').waitFor();
  await until('The grown page does not give way',() => places.get(2).covers.length === 1);
  await page.mouse.move(stage.x + 1,stage.y + 1);
  await page.mouse.down();
  await page.mouse.move(stage.x + width - 1,stage.y + place.height - 1,{steps:6});
  await page.mouse.up();
  await thread.waitFor();
  await thread.getByRole('button',{name:'Comment',exact:true}).click();
  await page.keyboard.type('Use the whole page');
  await thread.getByRole('button',{name:'Add annotation'}).click();
  await thread.waitFor({state:'hidden'});
  await shown('[data-tool=pen]').click();
  await until('The grown page does not come back',() => places.get(2).covers.length === 0);
  for (const side of ['left','right']) await until(`The drawing does not reach the ${side} edge`,async () => await look(second,corners[side]) !== blank[side]);
  assert.deepEqual(await bars(),grown,'The drawing makes the page larger');

  // A drawing over a frame stays as long as it is in the draft. Sent, it goes from the page, because it can lie over something else.
  await visit(FRAMED);
  await second.frameLocator('iframe').getByText('Diagram').waitFor();
  // Until the app hears of the new page, its tools are still those of the page before.
  await tab('Framed');
  await shown('[aria-busy=false]').first().waitFor();
  await until('The tools wait for the framed page',() => shown('.inspect').isEnabled());
  const bare = await look(second),count = shown('.review-count'),before = Number(await count.innerText());
  await shown('[data-tool=box]').click();
  await shown('.site-page.drawing .site-picture').waitFor();
  await until('The framed page does not give way',() => places.get(2).covers.length === 1);
  await page.mouse.move(stage.x + 60,stage.y + 200);
  await page.mouse.down();
  await page.mouse.move(stage.x + 260,stage.y + 300,{steps:6});
  await page.mouse.up();
  await thread.waitFor();
  await thread.getByRole('button',{name:'Comment',exact:true}).click();
  await page.keyboard.type('Drop this step');
  await thread.getByRole('button',{name:'Add annotation'}).click();
  await thread.waitFor({state:'hidden'});
  await shown('[data-tool=box]').click();
  await until('The framed page does not come back',() => places.get(2).covers.length === 0);
  await until('The draft is not over the frame',async () => await look(second) !== bare);
  const listed = shown('.review-note').filter({hasText:'Drop this step'});
  await count.click();
  await listed.locator('.jump-note').click();
  await thread.getByRole('button',{name:'Send now'}).click();
  await listed.getByText('Sent').waitFor();
  await count.click();
  await until('A sent drawing stays over the frame',async () => await look(second) === bare);
  // The list still shows it, on its own picture, and takes it away for good.
  await count.click();
  await listed.locator('.jump-note').click();
  await at('.browser:visible .snapshot.still').waitFor();
  await thread.getByRole('button',{name:'Remove'}).waitFor();
  await shot('sent');
  await page.keyboard.press('Escape');
  await thread.waitFor({state:'hidden'});
  await listed.locator('.remove-note').click();
  await until('The sent drawing cannot be removed',async () => Number(await count.innerText()) === before);
  assert.equal(await listed.count(),0);
  if (await shown('.review-list').isVisible()) await count.click();
  await until('The page does not come back after the removal',async () => await look(second) === bare);

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('A real page takes comments, quotes and drawings, and keeps them after a reload. A sent drawing goes from a frame and from the list.');
})().catch(error => {console.error(error);process.exit(1)});
