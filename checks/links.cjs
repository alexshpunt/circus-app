// Links in the chat: what a press opens, and the menu of the right button.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative} = require('./lib/native.cjs');
const ISSUE = 'https://linear.example/acme/issue/A-31',MAP = 'http://localhost:41785/';
const REPLY = `<p><a href="${ISSUE}" target="_blank">A-31</a> <a href="${MAP}" target="_blank">the map</a> <a href="mailto:ada%2Blamps@example.com?subject=Hi">Ada</a> <a href="docs/plan.md">the plan</a></p>`;

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const errors = [];
  async function start(open) {
    const context = await browser.newContext({viewport:{width:1600,height:900},permissions:['clipboard-read','clipboard-write']});
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror',error => errors.push(error.message));
    await open(page);
    const app = appOf(page);
    await app.locator('#projects').getByTitle('Open Backend',{exact:true}).click();
    await app.locator('#chat .response').first().waitFor();
    await app.locator('#chat .response').first().evaluate((response,html) => response.insertAdjacentHTML('beforeend',html),REPLY);
    const link = name => app.locator('#chat .response a').filter({hasText:name});
    const rows = () => app.locator('.pop.show .pop-row .name').allTextContents();
    const pick = name => app.locator('.pop.show .pop-row').filter({hasText:name}).click();
    const clipboard = () => page.evaluate(() => navigator.clipboard.readText());
    return {page,app,link,rows,pick,clipboard,close:() => context.close()};
  }

  // The Windows app has real pages.
  const {page,app,link,rows,pick,clipboard,close} = await start(page => openNative(page,{pages:true}));
  const sent = op => page.evaluate(op => messages.filter(message => message.type === 'page' && message.op === op).map(({id,url}) => url ? [id,url] : id),op);
  const outside = () => page.evaluate(() => messages.filter(({type}) => type === 'outside').map(({url}) => url));
  const loaded = (id,url) => page.evaluate(message => fromApp(message),{type:'page',id,event:'state',url,title:'Page '+id,loading:false,back:false,forward:false});
  const tabs = app.locator('#paneTabs [role=tab]');

  // The menu opens at the pointer.
  const box = await link('A-31').boundingBox();
  const point = {x:box.x + 6,y:box.y + 6};
  await page.mouse.click(point.x,point.y,{button:'right'});
  assert.deepEqual(await rows(),['Open in Circus','Open in your browser','Copy link']);
  const menu = await app.locator('.pop.show').boundingBox();
  assert.ok(Math.abs(menu.x - point.x) <= 1 && Math.abs(menu.y - point.y) <= 1,'The menu is away from the pointer');
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/link-menu.png'});
  await pick('Open in your browser');
  assert.deepEqual(await outside(),[ISSUE]);
  await link('A-31').click({modifiers:['Control']});
  assert.deepEqual(await outside(),[ISSUE,ISSUE]);
  assert.equal(await app.locator('.feedback-popup').isVisible(),false);
  assert.deepEqual(await sent('open'),[]);
  await link('A-31').click({button:'right'});
  await pick('Copy link');
  await app.locator('#toast').getByText('Copied',{exact:true}).waitFor();
  assert.equal(await clipboard(),ISSUE);
  await link('A-31').click({button:'right'});
  await page.keyboard.press('Enter');
  assert.deepEqual(await sent('go'),[[1,ISSUE]]);

  // The same link leads to its tab, while the page loads and after the site made the address longer.
  const count = await tabs.count();
  await link('A-31').click();
  await link('A-31').dblclick();
  await loaded(1,ISSUE + '/links-in-the-chat');
  await link('A-31').click();
  assert.deepEqual(await sent('open'),[1]);
  await link('the map').click();
  assert.deepEqual((await sent('go')).at(-1),[2,MAP]);
  assert.equal(await tabs.count(),count + 1);
  // The user went on in this tab, so the link opens its page in another one.
  await loaded(1,'https://linear.example/acme/inbox');
  await link('A-31').click();
  assert.deepEqual((await sent('go')).at(-1),[3,ISSUE]);

  // The address of a person.
  await link('Ada').click({button:'right'});
  assert.deepEqual(await rows(),['Write an email','Copy address']);
  await pick('Copy address');
  await page.waitForTimeout(100);
  assert.equal(await clipboard(),'ada+lamps@example.com');
  // A link to a file is not a web link.
  await link('the plan').click({button:'right'});
  assert.ok(!(await rows()).includes('Copy link'));

  // The copy buttons of the chat use the same clipboard.
  await page.keyboard.press('Escape');
  await app.locator('#chat .bubble').first().hover();
  await app.locator('#chat').getByRole('button',{name:/^Copy/}).first().click();
  await page.waitForTimeout(100);
  assert.notEqual(await clipboard(),'ada+lamps@example.com','A copy button leaves the clipboard as it was');
  await close();

  // In the browser version the side panel has the simulated pages.
  const web = await start(page => page.goto(pathToFileURL('prototype.html').href + '#projects'));
  await web.link('the map').click({button:'right'});
  await web.pick('Open in Circus');
  await web.app.locator('.browser:visible .address').waitFor();
  assert.equal(await web.app.locator('.browser:visible .address').inputValue(),'localhost:41785');

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('Links of the chat open where the user wants them.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
