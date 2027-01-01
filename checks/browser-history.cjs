// The browser suggests visited pages in its address field and shows the list of visits. The database is SQLite as in the app.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative,reloadNative} = require('./lib/native.cjs');
const {openView} = require('./lib/panel.cjs');
const hostSites = require('./lib/site-host.cjs');
const openDatabase = require('./lib/extension-database.cjs');
const DAY = 24 * 60 * 60 * 1000;
const TITLES = {'shop.example/':'Lantern Shop','shop.example/cart':'Cart','shop.example/brass-lanterns':'Brass lanterns for boats, porches and long winter evenings by the sea','news.example/':'News of the harbor','docs.example/guide':'Guide'};
const PAGE = title => `<!doctype html><title>${title}</title><body style="margin:0;padding:24px;font:16px/1.5 sans-serif"><h1>${title}</h1>`;

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const errors = [];

  async function start({database = openDatabase(),width = 1600,...options} = {}) {
    const context = await browser.newContext({viewport:{width,height:900}});
    await context.route(/^https?:\/\/(\w+\.example|www\.google\.com)\//,route => {
      const url = new URL(route.request().url());
      return url.host === 'broken.example' ? route.abort() : route.fulfill({contentType:'text/html',body:PAGE(TITLES[url.host + url.pathname] ?? 'Page')});
    });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror',error => errors.push(error.stack));
    const {sites,places} = await hostSites(context,page,{database});
    await openNative(page,{pages:true,passwords:false,databases:true,...options});
    const app = appOf(page),at = (selector,options) => app.locator(selector,options);
    async function until(what,ready) {
      for (let tries = 0; tries < 100; tries++) {
        if (await ready()) return;
        await page.waitForTimeout(50);
      }
      assert.fail(typeof what === 'function' ? await what() : what);
    }
    const field = at('.browser:visible .address'),rows = at('.address-list .pop-row'),visits = at('.browser:visible .visits [data-visit]');
    const tell = {
      page,app,at,sites,places,until,database,field,rows,visits,
      names:() => rows.locator('.name').allInnerTexts(),
      selected:() => at('.address-list .pop-row.sel .name').innerText(),
      tab:title => at('#paneTabs [aria-selected=true]').filter({hasText:title}).waitFor(),
      tabs:() => at('#paneTabs [role=tab]').count(),
      list:() => at('.address-list').isVisible(),
      openChat:async project => {
        await at('#projects').getByTitle(new RegExp(`^Open ${project}( · |$)`)).click();
        await at('#chat .bubble').first().waitFor();
      },
      async expectNames(expected) {
        let names;
        await until(() => `The list has ${JSON.stringify(names)} and not ${JSON.stringify(expected)}`,async () => (names = await tell.names()).join('|') === expected.join('|'));
      },
      async type(text) {
        await field.click();
        await page.keyboard.press('Control+A');
        await page.keyboard.press('Backspace');
        await page.keyboard.type(text);
      },
      async visit(url,title) {
        await tell.type(url);
        await page.keyboard.press('Enter');
        await tell.tab(title);
        await page.waitForTimeout(60);
      },
      async openHistory() {
        await at('.browser:visible .page-menu').click();
        await at('.pop.show').getByText('Browsing history').click();
        await at('.browser:visible .visits').waitFor();
      },
      shot:name => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/browser-history-${name}.png`}),
      theme:name => Promise.all(page.frames().map(frame => frame.evaluate(name => {document.documentElement.dataset.theme = name},name).catch(() => {}))),
      close:() => context.close()
    };
    return tell;
  }

  const one = await start();
  const {page,at,sites,places,until,database,field,rows,visits,names,selected,tab,tabs,list,openChat,expectNames,type,visit,openHistory,shot,theme} = one;
  const key = name => page.keyboard.press(name);
  const value = () => field.inputValue();

  // The visits of two chats.
  await openChat('Backend');
  await openView(one.app,'Browser');
  await visit('docs.example/guide','Guide');
  await visit('shop.example/cart','Cart');
  await visit('shop.example','Lantern Shop');
  await visit('shop.example/brass-lanterns','Brass lanterns');
  await visit('broken.example/lantern','broken.example');
  await visit('news.example','News of the harbor');
  await visit('shop.example','Lantern Shop');
  await openChat('Website');
  await openView(one.app,'Browser');

  // By address and by title. The first row is what Enter does, the last one is the search. No failed page.
  await type('lantern');
  await expectNames(['lantern','Lantern Shop',TITLES['shop.example/brass-lanterns']]);
  assert.match(await rows.first().innerText(),/Search the web/);
  assert.equal(await field.getAttribute('aria-expanded'),'true');
  await shot('suggestions');
  await key('ArrowDown');
  assert.deepEqual([await selected(),await value()],['Lantern Shop','shop.example']);
  await key('ArrowUp');
  await key('ArrowUp');
  assert.equal(await selected(),TITLES['shop.example/brass-lanterns']);
  await key('Escape');
  assert.deepEqual([await list(),await value()],[false,'lantern']);
  assert.deepEqual([await field.getAttribute('aria-expanded'),await field.getAttribute('aria-activedescendant')],['false',null]);
  await key('ArrowDown');
  await until('Down does not open the list',list);
  await expectNames(['lantern','Lantern Shop',TITLES['shop.example/brass-lanterns']]);
  await key('ArrowDown');
  await key('Enter');
  await tab('Lantern Shop');
  assert.ok(!await list());

  // A selected page that the late answer does not have leaves the field too.
  await type('lantern');
  await expectNames(['lantern','Lantern Shop',TITLES['shop.example/brass-lanterns']]);
  const answerAtOnce = database.run;
  let answerNow;
  const held = new Promise(resolve => {answerNow = resolve});
  database.run = async statements => {
    await held;
    return answerAtOnce(statements);
  };
  await page.keyboard.type(' b');
  await key('ArrowDown');
  assert.deepEqual([await selected(),await value()],['Lantern Shop','shop.example']);
  database.run = answerAtOnce;
  answerNow();
  await expectNames(['lantern b',TITLES['shop.example/brass-lanterns']]);
  assert.deepEqual([await selected(),await value()],['lantern b','lantern b']);
  await key('Escape');
  await key('Escape');

  // The field completes a site of three visits. A Backspace takes the added part away and it stays away.
  await type('sho');
  await until('The site is not completed',async () => await value() === 'shop.example');
  assert.equal(await field.evaluate(field => field.value.slice(field.selectionStart,field.selectionEnd)),'p.example');
  await shot('completion');
  await page.keyboard.type('p');
  assert.equal(await value(),'shop.example');
  await key('Backspace');
  await page.waitForTimeout(150);
  assert.equal(await value(),'shop');
  assert.match(await rows.first().innerText(),/Search the web/);
  await page.keyboard.type('.');
  await until('The next letter does not complete',async () => await value() === 'shop.example');
  await key('Enter');
  await tab('Lantern Shop');
  assert.equal(await sites.get(2).page.url(),'https://shop.example/');

  // The search row of a typed address, and the mouse. A page stays where it was with a click for a new tab.
  await type('docs.example/guide');
  await expectNames(['docs.example/guide','docs.example/guide']);
  await until('The row has no title',async () => /Guide/.test(await rows.first().innerText()));
  await rows.last().click();
  await until('The search does not open',() => sites.get(2).page.url() === 'https://www.google.com/search?q=docs.example%2Fguide');
  await type('cart');
  await expectNames(['cart','Cart']);
  let count = await tabs();
  await rows.last().click({modifiers:['Control']});
  await until('Ctrl+click opens no tab',async () => await tabs() === count + 1);
  await tab('Cart');
  await type('harbor');
  await expectNames(['harbor','News of the harbor']);
  await rows.last().click({button:'middle'});
  await until('The middle button opens no tab',async () => await tabs() === count + 2);
  await tab('News of the harbor');
  await type('guide');
  // The search of before is a visited page too.
  await expectNames(['guide','Page','Guide']);
  await rows.last().click();
  await tab('Guide');

  // Shift+Delete removes the page for good. The typed text and the search stay.
  await type('brass');
  await expectNames(['brass',TITLES['shop.example/brass-lanterns']]);
  await key('Shift+Delete');
  assert.equal((await names()).length,2,'The key removed a row that is no page');
  await key('ArrowDown');
  await key('Shift+Delete');
  await expectNames(['brass']);
  await key('Escape');
  await key('Escape');

  // Ctrl+H of the app and of the site.
  await field.click();
  await key('Control+H');
  await at('.browser:visible .visits').waitFor();
  await tab('Browsing history');
  await until('The visits do not come',async () => await visits.count() > 5);
  const id = await page.evaluate(() => messages.filter(({type,op}) => type === 'page' && op === 'place').at(-1).id);
  await until('The page lies over the list',() => !places.get(id).box);
  await shot('list');
  await key('Escape');
  await tab('Guide');
  await until('The page does not come back',() => !!places.get(id).box);
  await page.evaluate(id => fromApp({type:'page',id,event:'key',key:'h',ctrl:true}),id);
  await at('.browser:visible .visits').waitFor();
  await key('Control+H');
  await tab('Guide');

  // The list by days. Yesterday and an older day come from the clock of the rows.
  await database.run([{sql:'INSERT INTO visits (page, time) SELECT id, ? FROM pages WHERE url = ?',values:[Date.now() - DAY,'https://news.example/']},
    {sql:'INSERT INTO visits (page, time) SELECT id, ? FROM pages WHERE url = ?',values:[Date.now() - 9 * DAY,'https://docs.example/guide']}]);
  await openHistory();
  const days = at('.browser:visible .visits h3');
  await until('The days are missing',async () => await days.count() === 3);
  const [today,yesterday,older] = await days.allInnerTexts();
  assert.match(today,/^Today · /);
  assert.match(yesterday,/^Yesterday · /);
  assert.match(older,/^\w+day, /);
  assert.match(await visits.last().innerText(),/\d\d:\d\d[\s\S]*Guide[\s\S]*docs\.example\/guide/);
  assert.ok(!(await visits.allInnerTexts()).some(text => /broken|Brass/.test(text)),'The list has a failed or a removed page');
  await shot('days');
  await theme('ink');
  await shot('days-dark');
  await theme('paper');

  // Search, a new tab, remove one.
  const search = at('.browser:visible .visits input');
  assert.ok(await search.evaluate(field => field === document.activeElement),'The search has no focus');
  await page.keyboard.type('harbor');
  await until('The search does not work',async () => (await visits.allInnerTexts()).every(text => text.includes('News of the harbor')));
  const before = await visits.count();
  assert.ok(before > 1);
  count = await tabs();
  await visits.first().locator('.visit').click({modifiers:['Control']});
  await tab('News of the harbor');
  assert.equal(await tabs(),count + 1);
  await openHistory();
  await until('The visits do not come',async () => await visits.count() > 5);
  await page.keyboard.type('harbor');
  await until('The search does not work',async () => await visits.count() === before + 1);
  await visits.first().hover();
  await visits.first().getByRole('button',{name:/^Remove/}).click();
  await until('The visit is still there',async () => await visits.count() === before);
  assert.match(await at('.browser:visible .visits :focus').getAttribute('aria-label'),/^Remove/);
  await search.fill('no such page');
  await at('.browser:visible .visits').getByText('No visited page matches.').waitFor();
  await search.fill('');
  await visits.filter({hasText:'Cart'}).first().locator('.visit').click();
  await tab('Cart');

  // A start of the window keeps the visits and the removal, and off and on of the browser too.
  await reloadNative(page);
  await at('#chat .bubble').first().waitFor();
  const setBrowser = async on => {
    await key('Control+,');
    await at('#sections').getByRole('button',{name:'Extensions'}).click();
    await at('[data-extension=browser]').setChecked(on);
    await at('.back').click();
  };
  await setBrowser(false);
  await setBrowser(true);
  await openView(one.app,'Browser');
  await type('brass');
  await page.waitForTimeout(150);
  assert.deepEqual(await names(),['brass']);
  await type('harbor');
  await expectNames(['harbor','News of the harbor']);
  await key('Escape');
  await key('Escape');

  // Clear all asks first.
  await openHistory();
  await until('The visits do not come',async () => await visits.count() > 5);
  const clear = at('.browser:visible .visits').getByRole('button',{name:'Clear all…'});
  await clear.click();
  await at('.pop.show').getByText('Remove all visits of all chats?').waitFor();
  await shot('clear');
  await key('Escape');
  assert.ok(await visits.count() > 5,'Escape cleared the history');
  await clear.click();
  await at('.pop.show').getByText('Clear all',{exact:true}).click();
  await at('.browser:visible .visits').getByText('No visited pages yet.').waitFor();
  assert.ok(await clear.isDisabled());
  await shot('empty');
  await key('Escape');
  await type('harbor');
  await page.waitForTimeout(150);
  assert.deepEqual(await names(),['harbor']);
  await one.close();

  // 100,000 visits: typing, parts of the list and a narrow panel.
  const big = openDatabase();
  const many = await start({database:big,width:1100});
  await many.openChat('Backend');
  await openView(many.app,'Browser');
  await many.visit('shop.example','Lantern Shop');
  await big.run([
    {sql:`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 40000)
      INSERT INTO pages (id, url, title, site, text) SELECT 10 + i, 'https://' || site || path, title, site, site || path || char(10) || lower(title)
      FROM (SELECT i, 'site' || (i % 900) || '.example' AS site, '/page/' || i AS path, 'Page ' || i || ' of the harbor' AS title FROM n)`},
    {sql:'WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 100000) INSERT INTO visits (page, time) SELECT 11 + (i * 7919) % 40000, ? - i * 60000 FROM n',values:[Date.now()]}
  ]);
  await many.field.click();
  await many.field.evaluate(field => {
    window.delays = [];
    field.addEventListener('keydown',() => {
      const from = performance.now(),list = () => document.querySelector('.address-list .pop-list');
      const seen = list()?.innerHTML;
      const look = () => list() && list().innerHTML !== seen && list().children.length > 2 ? delays.push(performance.now() - from) : performance.now() - from < 2000 && requestAnimationFrame(look);
      requestAnimationFrame(look);
    },true);
  });
  for (const letter of 'harbor 12') {
    await many.page.keyboard.type(letter);
    await many.page.waitForTimeout(250);
  }
  const delays = await many.field.evaluate(() => delays.map(Math.round));
  console.log('From a key to the list with 100,000 visits, ms:',delays.join(' '));
  assert.ok(delays.length > 5 && delays.sort((a,b) => a - b)[delays.length >> 1] < 150,'The list is slow');
  await many.shot('narrow-suggestions');
  await many.page.keyboard.press('Escape');
  await many.page.keyboard.press('Escape');
  await many.openHistory();
  await many.until('The first part does not come',async () => await many.visits.count() === 100);
  await many.shot('narrow');
  await many.at('.browser:visible .visits-list').evaluate(list => {list.scrollTop = list.scrollHeight});
  await many.until('The next part does not come',async () => await many.visits.count() === 200);

  // The list says what is wrong, and suggestions fail quietly.
  const {run} = big;
  big.run = async () => {throw new Error('The disk is full.')};
  await many.page.keyboard.type('q');
  await many.at('.browser:visible .visits').getByText('The history did not open: The disk is full.').waitFor();
  await many.shot('error');
  big.run = run;
  await many.at('.browser:visible .visits').getByRole('button',{name:'Try again'}).click();
  await many.at('.browser:visible .visits').getByText('No visited page matches.').waitFor();
  await many.page.keyboard.press('Escape');
  big.run = async () => {throw new Error('The disk is full.')};
  await many.type('news.example');
  await many.expectNames(['news.example','news.example']);
  await many.page.keyboard.press('Enter');
  await many.tab('News of the harbor');
  await many.close();

  // The sample browser of the prototype has the same field and list, without the app.
  const context = await browser.newContext({viewport:{width:1600,height:900}}),sample = await context.newPage();
  sample.setDefaultTimeout(8000);
  sample.on('pageerror',error => errors.push(error.stack));
  await openNative(sample,{});
  const inSample = appOf(sample);
  await inSample.locator('#projects').getByTitle(/^Open Backend( · |$)/).click();
  await openView(inSample,'Browser');
  await inSample.locator('.browser:visible .address').click();
  await sample.keyboard.type('loc');
  await inSample.locator('.address-list .pop-row').nth(1).waitFor();
  assert.equal(await inSample.locator('.browser:visible .address').inputValue(),'localhost:3000');
  await sample.keyboard.press('Enter');
  await inSample.locator('#paneTabs [aria-selected=true]').filter({hasText:'Lantern Goods'}).waitFor();
  await sample.keyboard.press('Control+H');
  await inSample.locator('.browser:visible .visits [data-visit]').nth(7).waitFor();
  if (process.env.SHOTS) await sample.screenshot({path:`${process.env.SHOTS}/browser-history-sample.png`});
  await inSample.locator('.browser:visible .visits .visit').filter({hasText:'Idempotent'}).first().click();
  await inSample.locator('#paneTabs [aria-selected=true]').filter({hasText:'Idempotent requests'}).waitFor();
  await context.close();

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The browser suggests visited pages, completes a site and shows, searches and clears its history.');
})().catch(error => {console.error(error);process.exit(1)});
