// The browser saves pages with the star and Ctrl+D, and shows them in a list, on an empty tab and in the suggestions.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative,reloadNative} = require('./lib/native.cjs');
const {openView} = require('./lib/panel.cjs');
const hostSites = require('./lib/site-host.cjs');
const openDatabase = require('./lib/extension-database.cjs');
const LONG = 'Brass lanterns for boats, porches and long winter evenings by the sea';
const TITLES = {'shop.example/':'Lantern Shop','shop.example/cart':'Cart','shop.example/brass':LONG,'news.example/':'News of the harbor','docs.example/guide':'Guide'};
const PAGE = title => `<!doctype html><title>${title}</title><body style="margin:0;padding:24px;font:16px/1.5 sans-serif"><h1>${title}</h1>`;

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const errors = [];
  const shot = (page, name) => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/browser-bookmarks-${name}.png`});
  const theme = (page, name) => Promise.all(page.frames().map(frame => frame.evaluate(name => {document.documentElement.dataset.theme = name},name).catch(() => {})));

  async function start(width, database) {
    const context = await browser.newContext({viewport:{width,height:900}});
    await context.route(/^https?:\/\/\w+\.example\//,route => {
      const url = new URL(route.request().url());
      return url.host === 'broken.example' ? route.abort() : route.fulfill({contentType:'text/html',body:PAGE(TITLES[url.host + url.pathname] ?? 'Page')});
    });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror',error => errors.push(error.stack));
    const {sites,places} = database ? await hostSites(context,page,{database}) : {};
    await openNative(page,database ? {pages:true,passwords:false,databases:true} : {});
    const app = appOf(page),at = (selector,options) => app.locator(selector,options);
    async function until(what,ready) {
      for (let tries = 0; tries < 100; tries++) {
        if (await ready()) return;
        await page.waitForTimeout(50);
      }
      assert.fail(what);
    }
    const field = at('.browser:visible .address'),star = at('.browser:visible .bookmark');
    const tell = {
      page,app,at,until,sites,places,field,star,
      rows:at('.browser:visible .visits [data-visit]'),starts:at('.browser:visible .bookmark-rows .view-row'),
      key:name => page.keyboard.press(name),
      isSaved:async on => until(`The star is not ${on ? 'filled' : 'empty'}`,async () => await star.isVisible() && await star.getAttribute('aria-pressed') === String(on)),
      tab:title => at('#paneTabs [aria-selected=true]').filter({hasText:title}).waitFor(),
      tabs:() => at('#paneTabs [role=tab]').count(),
      async openChat(project) {
        await at('#projects').getByTitle(new RegExp(`^Open ${project}( · |$)`)).click();
        await at('#chat .bubble').first().waitFor();
      },
      async visit(url,title) {
        await field.click();
        await field.fill(url);
        await page.keyboard.press('Enter');
        await tell.tab(title);
        await star.waitFor();
      },
      async save(url,title) {
        await tell.visit(url,title);
        await star.click();
        await tell.isSaved(true);
      },
      async openList() {
        await at('.browser:visible .page-menu').click();
        await at('.pop.show').getByText('Bookmarks',{exact:true}).click();
        await at('.browser:visible .visits').waitFor();
      }
    };
    return tell;
  }
  const lastPlace = page => page.evaluate(() => messages.filter(({type,op}) => type === 'page' && op === 'place').at(-1).id);

  const database = openDatabase(),one = await start(1600,database);
  const {page,at,until,places,field,star,rows,starts,key,isSaved,tab,tabs,openChat,visit,save,openList} = one;
  await openChat('Backend');
  await openView(one.app,'Browser');
  await page.waitForTimeout(150);
  assert.deepEqual([await star.isVisible(),await starts.count(),await at('.browser:visible .browser-start').isVisible()],[false,0,false],'An empty tab without bookmarks changed');

  // The star saves and removes. Another page has its own.
  await visit('shop.example/cart?table=4#total','Cart');
  await isSaved(false);
  assert.equal(await star.getAttribute('aria-label'),'Bookmark this page');
  await shot(page,'star');
  await star.click();
  await isSaved(true);
  assert.equal(await star.getAttribute('aria-label'),'Remove the bookmark');
  await shot(page,'star-saved');
  await star.click();
  await isSaved(false);
  await star.click();
  await isSaved(true);
  await visit('shop.example','Lantern Shop');
  await isSaved(false);

  // Ctrl+D in the app and over the site. The focus goes back to the site.
  await field.click();
  await key('Control+D');
  await isSaved(true);
  assert.ok(await field.evaluate(field => field === document.activeElement),'Ctrl+D took the focus from the field');
  // A held key repeats. It counts once.
  await page.keyboard.down('Control');
  await page.keyboard.down('d');
  await page.keyboard.down('d');
  await page.keyboard.up('d');
  await page.keyboard.up('Control');
  await isSaved(false);
  await key('Control+D');
  await isSaved(true);
  await visit('news.example','News of the harbor');
  const id = await lastPlace(page);
  const fromSite = event => page.evaluate(message => fromApp(message),{type:'page',id,event:'key',ctrl:true,shift:false,...event});
  const focuses = () => page.evaluate(id => messages.filter(message => message.type === 'page' && message.op === 'focus' && message.id === id).length,id);
  const before = await focuses();
  await fromSite({key:'d'});
  await isSaved(true);
  assert.equal(await focuses(),before + 1,'The site did not get the focus back');

  // The list of the app and of the site, the newest first. The page gives way to it.
  await fromSite({key:'o',shift:true});
  await tab('Bookmarks');
  await until('The bookmarks do not come',async () => await rows.count() === 3);
  assert.deepEqual(await rows.locator('.name').allInnerTexts(),['News of the harbor','Lantern Shop','Cart']);
  assert.match(await rows.last().innerText(),/shop\.example\/cart\?table=4#total/);
  assert.deepEqual([await at('.browser:visible .visits h3').count(),await at('.browser:visible .visits time').count(),await at('.browser:visible [data-do=clear]').isVisible()],[0,0,false]);
  assert.ok(!await star.isVisible(),'The star shows over the list');
  await until('The page lies over the list',() => !places.get(id).box);
  await key('Escape');
  await tab('News of the harbor');
  await isSaved(true);
  await fromSite({key:'o',shift:true});
  await tab('Bookmarks');
  await key('Control+H');
  await tab('Browsing history');
  assert.ok(await at('.browser:visible [data-do=clear]').isVisible());
  await key('Control+Shift+O');
  await tab('Bookmarks');
  await key('Control+Shift+O');
  await tab('News of the harbor');

  // Search, a click, a new tab.
  await save('shop.example/brass','Brass lanterns');
  await openList();
  const search = at('.browser:visible .visits input');
  assert.ok(await search.evaluate(field => field === document.activeElement),'The search has no focus');
  await until('The bookmarks do not come',async () => await rows.count() === 4);
  await shot(page,'list');
  await theme(page,'ink');
  await shot(page,'list-dark');
  await theme(page,'paper');
  await page.keyboard.type('shop lantern');
  await until('The search does not work',async () => await rows.count() === 2);
  await search.fill('no such page');
  await at('.browser:visible .visits').getByText('No bookmark matches.').waitFor();
  await search.fill('');
  await until('The bookmarks do not come back',async () => await rows.count() === 4);
  let count = await tabs();
  await rows.filter({hasText:'Cart'}).locator('.visit').click({modifiers:['Control']});
  await tab('Cart');
  await rows.first().waitFor({state:'hidden'});
  assert.equal(await tabs(),count + 1);
  await openList();
  await rows.filter({hasText:'News'}).locator('.visit').click({button:'middle'});
  await tab('News of the harbor');
  assert.equal(await tabs(),count + 2);
  await openList();
  await rows.filter({hasText:'Cart'}).locator('.visit').click();
  await tab('Cart');
  await isSaved(true);

  // The other chat sees a change at once, in the star, the open list and an empty tab.
  await openChat('Website');
  await openView(one.app,'Browser');
  await starts.nth(3).waitFor();
  assert.match(await starts.first().innerText(),/Brass lanterns[\s\S]*shop\.example/);
  const empty = await lastPlace(page);
  await until('The empty page lies over the bookmarks',() => places.get(empty).box === null || places.get(empty).covers.length === 1);
  await page.waitForTimeout(500);
  await shot(page,'start');
  await theme(page,'ink');
  await shot(page,'start-dark');
  await theme(page,'paper');
  await starts.filter({hasText:'News'}).click();
  await tab('News of the harbor');
  await isSaved(true);
  assert.equal(await starts.first().isVisible(),false);
  await star.click();
  await isSaved(false);
  await openChat('Backend');
  await openList();
  await until('The removed bookmark is still there',async () => await rows.count() === 3);
  await rows.first().hover();
  await rows.first().getByRole('button',{name:/^Remove .* from bookmarks$/}).click();
  await until('The bookmark is still there',async () => await rows.count() === 2);
  assert.match(await at('.browser:visible .visits :focus').getAttribute('aria-label'),/^Remove Lantern Shop/);
  await key('Escape');

  // A page without encryption, such as one of a local server, shows its site too.
  await save('http://dev.example/','Page');
  await openChat('Website');
  await openView(one.app,'Browser');
  await starts.nth(2).waitFor();
  assert.equal(await starts.first().locator('small').innerText(),'dev.example');
  await openChat('Backend');
  await star.click();
  await isSaved(false);

  // Suggestions: a bookmark without a visit stands first and has a star. Shift+Delete keeps it.
  await database.run([{sql:"INSERT INTO bookmarks (url, title, site, text, page) VALUES ('https://docs.example/guide', 'Guide to lanterns', 'docs.example', 'docs.example/guide' || char(10) || 'guide to lanterns', 'https://docs.example/guide')"}]);
  const names = () => at('.address-list .pop-row .name').allInnerTexts();
  await field.click();
  await field.fill('');
  await page.keyboard.type('lantern');
  await until('The bookmarks are not suggested',async () => (await names()).length === 4);
  assert.deepEqual((await names()).slice(1).sort(),['Guide to lanterns','Lantern Shop',LONG].sort());
  assert.equal((await names()).at(-1),LONG,'A visited page stands above a bookmark');
  assert.ok(!await star.isVisible(),'The star shows next to the typed text');
  await shot(page,'suggestions');
  await key('ArrowDown');
  const first = await at('.address-list .pop-row.sel .name').innerText();
  await key('Shift+Delete');
  await page.waitForTimeout(200);
  assert.ok((await names()).includes(first),'Shift+Delete removed a bookmark');
  await key('Escape');
  await key('Escape');

  // A page that did not load has no star.
  await field.click();
  await field.fill('broken.example/plan');
  await key('Enter');
  await tab('broken.example');
  await until('The page still loads',async () => await at('.browser:visible .site-stage').getAttribute('aria-busy') === 'false');
  assert.ok(!await star.isVisible(),'A page that did not load has a star');

  // A failure: the star goes back and says why.
  await visit('docs.example/plan','Page');
  await isSaved(false);
  const {run} = database;
  let fail;
  const held = new Promise((_,reject) => {fail = () => reject(new Error('The disk is full.'))});
  database.run = () => held;
  await star.click();
  assert.equal(await star.getAttribute('aria-pressed'),'true','The star waits for the database');
  // The message shows for 1.2 seconds, so the wait for it starts before the failure.
  const told = at('#toast').getByText('The bookmark was not saved: The disk is full.').waitFor();
  fail();
  await Promise.all([told,isSaved(false)]);
  await openList();
  await at('.browser:visible .visits').getByText('The list of bookmarks did not open: The disk is full.').waitFor();
  database.run = run;
  await at('.browser:visible .visits').getByRole('button',{name:'Try again'}).click();
  await until('The list does not come back',async () => await rows.count() === 3);
  await key('Escape');

  // A start of the window, and off and on of the browser, keep the bookmarks.
  await reloadNative(page);
  await at('#chat .bubble').first().waitFor();
  for (const on of [false,true]) {
    await key('Control+,');
    await at('#sections').getByRole('button',{name:'Extensions'}).click();
    await at('[data-extension=browser]').setChecked(on);
    await at('.back').click();
  }
  await openView(one.app,'Browser');
  await starts.nth(2).waitFor();
  await page.context().close();

  // A narrow panel, and many bookmarks: the list comes in parts.
  const big = openDatabase(),many = await start(1100,big);
  await many.openChat('Backend');
  await openView(many.app,'Browser');
  await many.save('shop.example/brass','Brass lanterns');
  await many.at('.browser:visible .bookmark').click();
  await many.isSaved(false);
  await many.openList();
  await many.at('.browser:visible .visits').getByText('No bookmarks yet. Ctrl+D saves the open page.').waitFor();
  await shot(many.page,'empty');
  await many.key('Escape');
  await big.run([{sql:`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 250)
    INSERT INTO bookmarks (url, title, site, text, page) SELECT 'https://site' || i || '.example/lanterns', '${LONG} ' || i, 'site' || i || '.example', 'site' || i, 'https://site' || i || '.example/lanterns' FROM n`}]);
  await many.openList();
  await many.until('The first part does not come',async () => await many.rows.count() === 100);
  await shot(many.page,'narrow');
  await many.at('.browser:visible .visits-list').evaluate(list => {list.scrollTop = list.scrollHeight});
  await many.until('The next part does not come',async () => await many.rows.count() === 200);
  await many.openChat('Website');
  await openView(many.app,'Browser');
  await many.starts.nth(49).waitFor();
  assert.ok(await many.starts.first().evaluate(row => row.scrollWidth <= row.clientWidth && row.parentElement.getBoundingClientRect().width <= 320),'A long title widens the row');
  await many.page.waitForTimeout(500);
  await shot(many.page,'narrow-start');
  await many.page.context().close();

  // The sample browser of the prototype has the same star, list and rows, without the app.
  const sample = await start(1600);
  await sample.openChat('Backend');
  await openView(sample.app,'Browser');
  assert.equal(await sample.starts.count(),0);
  await sample.save('localhost:3000/checkout','Checkout');
  await sample.key('Control+Shift+O');
  await sample.tab('Bookmarks');
  await sample.rows.first().waitFor();
  assert.equal(await sample.rows.count(),1);
  await sample.key('Escape');
  await sample.tab('Checkout');
  await sample.key('Control+D');
  await sample.isSaved(false);
  await sample.key('Control+D');
  await sample.isSaved(true);
  await sample.key('Alt+ArrowLeft');
  await sample.starts.first().waitFor();
  await shot(sample.page,'sample');
  await sample.starts.first().click();
  await sample.tab('Checkout');
  await sample.page.context().close();

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The browser saves pages with the star and Ctrl+D, lists and suggests them and shows them on an empty tab.');
})().catch(error => {console.error(error);process.exit(1)});
