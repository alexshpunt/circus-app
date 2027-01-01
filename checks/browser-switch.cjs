// Settings → Extensions → Browser: off takes the browser out of all open chats and deletes nothing, on brings it back.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative,reloadNative} = require('./lib/native.cjs');
const {openView} = require('./lib/panel.cjs');
const hostSites = require('./lib/site-host.cjs');
const SHOP = 'https://shop.example/',NEWS = 'https://news.example/';
const PAGE = title => `<!doctype html><title>${title}</title><body style="margin:0;padding:24px;font:16px/1.5 sans-serif"><p id="lead">Every lantern is made by hand and tested for a week.</p>`;

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const errors = [];

  async function start(options) {
    const context = await browser.newContext({viewport:{width:1600,height:900}});
    for (const [url,title] of [[SHOP,'Lantern Shop'],[NEWS,'News']]) {
      await context.route(url + '**',route => route.fulfill({contentType:'text/html',body:PAGE(title)}));
    }
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror',error => errors.push(error.stack));
    const {sites} = await hostSites(context,page);
    await openNative(page,{pages:true,passwords:true,...options});
    const app = appOf(page),at = (selector,options) => app.locator(selector,options);
    async function until(what,ready) {
      for (let tries = 0; tries < 100; tries++) {
        if (await ready()) return;
        await page.waitForTimeout(50);
      }
      assert.fail(what);
    }
    return {
      page,app,at,sites,until,
      toggle:at('[data-extension=browser]'),
      // In every open chat, also in those that are not on the screen.
      inAll:async selector => (await Promise.all(page.frames().map(frame => frame.locator(selector).count()))).reduce((sum,count) => sum + count,0),
      sections:() => at('#sections button').allInnerTexts(),
      async openSettings() {
        await page.keyboard.press('Control+,');
        await at('#sections').getByRole('button',{name:'Extensions'}).click();
      },
      leaveSettings:() => at('.back').click(),
      async visit(url,title) {
        await openView(app,'Browser');
        await page.keyboard.type(url);
        await page.keyboard.press('Enter');
        await at('#paneTabs [aria-selected=true]').filter({hasText:title}).waitFor();
      },
      shot:name => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/browser-switch-${name}.png`}),
      close:() => context.close()
    };
  }

  // Two chats with a page each. The first one has a comment that is not sent.
  const {page,at,sites,until,toggle,inAll,sections,openSettings,leaveSettings,visit,shot,close} = await start();
  const openChat = async project => {
    await at('#projects').getByTitle(new RegExp(`^Open ${project}( · |$)`)).click();
    await at('#chat .bubble').first().waitFor();
  };
  const thread = at('.review-thread:visible'),notes = at('.annotations .jump-note');
  await openChat('Backend');
  await visit(SHOP,'Lantern Shop');
  const site = sites.get(1).page;
  await until('The tools wait for the page',() => at('.browser:visible .inspect').isEnabled());
  const lead = await site.locator('#lead').boundingBox();
  await site.mouse.move(lead.x + 2,lead.y + 12);
  await site.mouse.down();
  await site.mouse.move(lead.x + 160,lead.y + 12,{steps:5});
  await site.mouse.up();
  await thread.getByRole('button',{name:'Comment',exact:true}).click();
  await page.keyboard.type('Say how it is tested');
  await thread.getByRole('button',{name:'Add annotation'}).click();
  await openChat('Website');
  await visit(NEWS,'News');
  assert.equal(await inAll('.browser'),2);

  // Off. The pages close, and the switch keeps the focus.
  await openSettings();
  assert.ok(await toggle.isChecked(),'The browser is off by default');
  assert.ok((await sections()).includes('Passwords'));
  await shot('on');
  await toggle.focus();
  await page.keyboard.press('Space');
  await until('A chat still has the browser',async () => await inAll('.browser') === 0);
  await until('A page runs on',() => [1,2].every(id => sites.get(id).page.isClosed()));
  assert.ok(!(await sections()).includes('Passwords'),'Settings still has the passwords');
  assert.ok(await toggle.evaluate(field => field === document.activeElement),'The switch lost the focus');
  await shot('off');

  // Nothing of it is left in the chat, and a link leads out.
  async function lookWithout() {
    // The panel is closed, as after the last tab of the user.
    if (!await at('#addPane').isVisible()) await at('#actToggle').click();
    if (!await at('#docNew').isVisible()) await at('#addPane').click();
    await at('#docNew .view-row').first().waitFor();
    assert.ok(!(await at('#docNew .view-row').allInnerTexts()).some(text => text.includes('Browser')),'A new tab offers the browser');
    await at('#chat .response').first().evaluate((response,url) => response.insertAdjacentHTML('beforeend',`<p><a href="${url}">the shop</a></p>`),SHOP);
    const link = at('#chat .response a').filter({hasText:'the shop'}).first();
    await link.click({button:'right'});
    assert.deepEqual(await at('.pop.show .pop-row .name').allTextContents(),['Open in your browser','Copy link']);
    await page.keyboard.press('Escape');
    await link.click();
    assert.equal((await page.evaluate(() => messages.filter(({type}) => type === 'outside'))).at(-1)?.url,SHOP);
  }
  await leaveSettings();
  await lookWithout();
  await openChat('Backend');
  await lookWithout();
  await at('.annotations [data-click=toggle]').click();
  assert.match(await notes.first().innerText(),/Say how it is tested/,'The comment left the message');
  await notes.first().click();
  await at('#toast').getByText('No view can show this comment now.').waitFor({state:'attached'});
  await shot('draft');

  // On. The page comes with the comment.
  await openSettings();
  await toggle.check();
  assert.ok((await sections()).includes('Passwords'));
  await leaveSettings();
  await notes.first().click();
  await at('#paneTabs [aria-selected=true]').filter({hasText:'Lantern Shop'}).waitFor();
  await thread.waitFor();
  assert.equal(await thread.locator('textarea').inputValue(),'Say how it is tested');
  assert.equal(await at('.browser:visible .review-count').innerText(),'1');
  await page.keyboard.press('Escape');

  // Off again. The choice outlives a start of the window, and the comment goes with the message.
  await openSettings();
  await toggle.uncheck();
  await leaveSettings();
  await reloadNative(page);
  await at('#chat .bubble').first().waitFor();
  assert.equal(await inAll('.browser'),0);
  await at('.annotations').waitFor();
  await at('#composer .ProseMirror:visible, #input:visible').first().click();
  await page.keyboard.press('Enter');
  await at('#chat .u-wrap').filter({hasText:'Say how it is tested'}).waitFor();
  await openSettings();
  assert.ok(!await toggle.isChecked(),'The choice is gone after a start');
  await close();

  // The agent host does not answer. The browser works, and the choice goes to the host when it is there.
  const late = await start({agents:true});
  await late.page.evaluate(() => {
    const send = chrome.webview.postMessage;
    window.asked = [];
    chrome.webview.postMessage = message => {
      send(message);
      if (message.type === 'agents') asked.push(message.message);
    };
  });
  await late.page.evaluate(() => runner.openStored(document.querySelector('iframe').contentWindow,
    {title:'One',real:{session:'One'},state:{harness:'pi',folder:'~'}}));
  await late.at('#input, #composer .ProseMirror').first().waitFor();
  await late.visit(SHOP,'Lantern Shop');
  await late.openSettings();
  await late.toggle.uncheck();
  await late.until('The browser waits for the host',async () => await late.inAll('.browser') === 0);
  await late.page.evaluate(() => fromApp({type:'agents',message:{op:'ready',agents:[{id:'pi',name:'Pi',options:[]}],folders:['~'],extensions:[],
    settings:{summaries:{enabled:false,prompt:null,agents:{}},extensions_off:['poll']}}}));
  await late.until('The host does not get the choice',() => late.page.evaluate(() => asked.some(({op}) => op === 'change_settings')));
  const {settings} = await late.page.evaluate(() => asked.find(({op}) => op === 'change_settings'));
  assert.deepEqual(settings.extensions_off,['poll','browser']);
  assert.ok('summaries' in settings,'The other settings are lost');
  await late.close();

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The browser goes out of all chats with its switch, and comes back with its comments.');
})().catch(error => {console.error(error);process.exit(1)});
