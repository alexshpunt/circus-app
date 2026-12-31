// The browser of the side panel: addresses, the way back, reload, and comments that outlive their tab.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative} = require('./lib/native.cjs');
const {openView} = require('./lib/panel.cjs');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1600,height:900}}),errors = [];
  page.on('pageerror',error => errors.push(error.message));
  await openNative(page);
  const app = appOf(page),at = selector => app.locator(selector),shown = selector => at('.browser:visible '+selector).filter({visible:true});
  const tab = label => at('#paneTabs [aria-selected=true]').filter({hasText:label}).waitFor();
  const shot = async name => {if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/browser-${name}.png`})};
  const go = async text => {await shown('.address').fill(text);await page.keyboard.press('Enter')};
  await at('#projects').getByTitle('Open Backend',{exact:true}).click();
  await at('#chat .bubble').first().waitFor();

  // A new browser waits for an address. The tab takes the title of the page.
  await openView(app,'Browser');
  assert.ok(await shown('.address').evaluate(field => field === field.ownerDocument.activeElement));
  assert.ok(await shown('.inspect').isDisabled());
  await shot('start');
  await page.keyboard.type('http://localhost:3000/');
  await page.keyboard.press('Enter');
  await tab('Lantern Goods');
  assert.equal(await shown('.address').inputValue(),'localhost:3000');
  await shown('.site-head a').last().click();
  await tab('Checkout');
  await page.keyboard.press('Alt+ArrowLeft');
  await tab('Lantern Goods');
  await page.keyboard.press('Alt+ArrowRight');
  await tab('Checkout');

  // Words search. An address that the prototype cannot open says so. Escape stops the way there.
  await go('retry key');
  await tab('Search');
  assert.equal(await shown('.site-links a').innerText(),'Idempotent requests');
  await go('example.org/a');
  await shown('h1').filter({hasText:'example.org/a'}).waitFor();
  assert.match(await shown('.site').innerText(),/no network/);
  const labels = await shown('.address').evaluate(field => {
    const reload = field.closest('.review-bar').querySelector('[data-go=reload]'),press = key => field.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));
    field.value = 'localhost:3000';
    press('Enter');
    const loading = reload.getAttribute('aria-label');
    press('Escape');
    return [loading,field.value];
  });
  assert.deepEqual(labels,['Stop','example.org/a']);
  assert.equal(await shown('[data-go=reload]').getAttribute('aria-label'),'Reload');

  // A field of a page can be marked, and the comment stays with it after a reload.
  await go('localhost:3000/checkout');
  await tab('Checkout');
  await shown('input[name=card]').fill('4242');
  await shown('.inspect').click();
  await shown('input[name=card]').click();
  await at('.review-thread:visible').waitFor();
  await page.keyboard.press('Enter');
  await page.keyboard.type('Group the digits');
  await shot('comment');
  await at('.review-thread:visible').getByRole('button',{name:'Add annotation'}).click();
  await at('.review-thread:visible').waitFor({state:'hidden'});
  assert.equal(await shown('.review-count').innerText(),'1');
  await shown('[data-go=reload]').click();
  await at('.browser:visible .review-stage[aria-busy=false]').waitFor();
  assert.equal(await shown('input[name=card]').inputValue(),'','Reload draws the page again');
  assert.ok(await shown('input[name=card]').evaluate(field => field.matches('.review-target')));

  // The comment brings its page back after its tab is closed.
  await at('#paneTabs [aria-selected=true]').press('Delete');
  assert.equal(await at('.browser').count(),0);
  await at('.annotations [data-click=toggle]').click();
  await at('.annotations .jump-note').filter({hasText:'Group the digits'}).click();
  await tab('Checkout');
  assert.ok(await shown('input[name=card]').evaluate(field => field.matches('.review-current')));

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The browser opens addresses, goes back and keeps the comments on its pages.');
})().catch(error => {console.error(error);process.exit(1)});
