// The plans of the agent above the message field: the row with its step, bar and count, the steps that it opens, several
// plans, a long one, one in Markdown, the end of a plan and a reload.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const {reload} = require('./lib/native.cjs');
const uneven = require('./lib/gaps.cjs');

const SHOP = '/home/ada/shop',shots = process.env.SHOTS;
const NAMES = ['Read the two references','Measure the gaps of the `composer`','Compare the headers of the calls','Fix the height of the composer, also when the window is narrow and the draft has several lines','Write the check','Run the checks','Write the report'];
// at: the number of finished steps. The next one runs.
const plan = (at, {planId = 'main',names = NAMES} = {}) => ({sessionUpdate:'plan_update',plan:{type:'items',planId,
  entries:names.map((content, i) => ({content,priority:'medium',status:i < at ? 'completed' : i === at ? 'in_progress' : 'pending'}))}});
const TEXT = '**Migration**\n\n- Copy the old list first, then switch the readers.\n- Keep the old file for one release.\n';
const LONG = Array.from({length:40},(_,i) => `Part ${i + 1} of the long work`);

let failed;
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1300,height:850},reducedMotion:'reduce'}),errors = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror',error => errors.push(error.stack));
  const app = appOf(page),find = (selector, options) => app.locator(selector,options);
  const shot = async name => {if (shots) await page.screenshot({path:`${shots}/plans-${name}.png`})};
  async function looks(name) {
    assert.deepEqual((await find('body').evaluate(uneven)).problems,[]);
    if (!shots) return;
    await shot(name);
    const paint = theme => Promise.all([page,app].map(place => place.locator('html').first().evaluate((root,theme) => {root.dataset.theme = theme},theme)));
    await paint('ink');
    await shot(name + '-dark');
    await paint('paper');
    await page.setViewportSize({width:480,height:850});
    await shot(name + '-narrow');
    await page.setViewportSize({width:1300,height:850});
  }
  failed = async () => {
    await shot('failed');
    console.error(errors.join('\n'));
  };
  const tell = (...updates) => page.evaluate(updates => {for (const update of updates) tell('shop',update)},updates);
  const rows = find('#plans .field-row'),row = rows.first(),head = row.locator('>summary');
  const says = async (words, which = head) => {
    await which.filter({hasText:words}).waitFor();
    return (await which.innerText()).split(/\s*\n\s*/).filter(Boolean);
  };

  await openWithDisks(page,{disks:{'':createDisk(SHOP,{'readme.md':'# Shop'})},reply:'The shop runs.'});
  await openChat(page,{title:'Shop',session:'shop',folder:SHOP});
  await find('#chat .reply').first().waitFor();
  assert.equal(await rows.count(),0,'no plan, no row');

  // The row has the step that runs, without the signs of Markdown, and follows the work.
  await tell({sessionUpdate:'state_update',state:'running'},plan(1));
  assert.deepEqual(await says('1 of 7'),['Plan','Measure the gaps of the composer','1 of 7']);
  assert.equal(await row.evaluate(({open}) => open),false);
  await looks('closed');
  // It does not move the field out of the window, and it lines up with the field.
  const edges = await find('.compose-stack').evaluate(stack => ['#plans .field-row','.draft-shell'].map(part => {
    const {left,right} = stack.querySelector(part).getBoundingClientRect();
    return [Math.round(left),Math.round(right)];
  }));
  assert.deepEqual(edges[0],edges[1],'the row is as wide as the field');
  // It stands over the chat, which must not show through it in Minimal.
  const change = current => require('./lib/theme-contrast.cjs').change(page,current);
  await change({style:'Minimal',mode:'Dark'});
  await app.locator('html[data-style=Minimal]').waitFor();
  assert.equal(...await row.evaluate(row => [row,row.ownerDocument.body].map(part => getComputedStyle(part).backgroundColor)),'the row has the color of the chat');
  await change(null);
  await app.locator('html[data-style=Circus]').waitFor();

  // The keyboard opens it. It stays open and keeps the focus while the plan goes on.
  await head.focus();
  await page.keyboard.press('Enter');
  await row.locator('li.step-now',{hasText:'Measure the gaps'}).waitFor();
  assert.equal(await row.locator('li.step-now code').innerText(),'composer');
  await tell(plan(3));
  await says('3 of 7');
  assert.equal(await row.evaluate(({open,firstElementChild}) => open && firstElementChild === document.activeElement),true);
  assert.deepEqual([await row.locator('li.step-done').count(),await row.locator('li.step-now').count(),await row.locator('li').count()],[3,1,7]);
  // The finished steps are one line. It opens them, and stays open while the plan goes on.
  const fold = row.locator('.steps-done>summary'),finished = row.locator('li.step-done');
  assert.equal((await fold.innerText()).trim(),'3 done');
  assert.equal(await finished.first().isVisible(),false);
  await looks('folded');
  await fold.click();
  await finished.first().waitFor();
  await tell(plan(4));
  await fold.filter({hasText:'4 done'}).waitFor();
  assert.equal(await finished.last().isVisible(),true);
  await tell(plan(3));
  await fold.filter({hasText:'3 done'}).waitFor();
  assert.equal(await row.getByRole('img',{name:'Done'}).count(),3);
  await head.focus();
  assert.equal(await row.locator('.plan-bar').evaluate(bar => Math.round(100 * bar.firstChild.getBoundingClientRect().width / bar.getBoundingClientRect().width)),43);
  await looks('open');

  // Each plan has a row of its own. A text has the name of its first line.
  await tell({sessionUpdate:'plan_update',plan:{type:'markdown',planId:'text',content:TEXT}});
  const second = rows.nth(1);
  assert.deepEqual(await says('Migration',second.locator('>summary')),['Migration','Text of the agent']);
  await head.click();
  await second.locator('>summary').click();
  assert.equal(await second.locator('li').count(),2);
  await looks('two');
  await second.locator('>summary').click();

  // A long plan scrolls inside of its row and opens at the step that runs.
  await tell(plan(24,{planId:'long',names:LONG}));
  const third = rows.nth(2);
  await third.locator('>summary').click();
  await third.locator('li.step-now').waitFor();
  await page.waitForFunction(() => [...document.querySelectorAll('iframe')].some(({contentDocument}) => {
    const step = contentDocument?.querySelector('#plans .field-row:nth-child(3) li.step-now'),box = step?.closest('.field-row-content').getBoundingClientRect(),place = step?.getBoundingClientRect();
    return step && place.top >= box.top && place.bottom <= box.bottom;
  }));
  assert.ok((await third.boundingBox()).height < 280,'the long plan keeps the chat in view');
  await looks('long');
  await page.setViewportSize({width:700,height:420});
  assert.ok(await find('#input, #rich').first().evaluate(field => field.closest('.composer').getBoundingClientRect().bottom <= innerHeight),'the field stays in a low window');
  await page.setViewportSize({width:1300,height:850});

  // Each goes alone, and an unknown one changes nothing.
  await tell({sessionUpdate:'plan_removed',planId:'long'},{sessionUpdate:'plan_removed',planId:'nobody'});
  await third.waitFor({state:'detached'});
  assert.equal(await rows.count(),2);

  // The plans are there after a reload.
  await page.evaluate(updates => sessionStorage.setItem('replayed',JSON.stringify(updates)),[plan(3),{sessionUpdate:'plan_update',plan:{type:'markdown',planId:'text',content:TEXT}}]);
  await reload(page);
  await openChat(page,{title:'Shop',session:'shop',folder:SHOP});
  await says('3 of 7');
  assert.equal(await rows.count(),2);

  // A finished plan says so. It stays with the answer and goes with the next message, and a text stays.
  await tell({sessionUpdate:'state_update',state:'running'},plan(7),{sessionUpdate:'state_update',state:'idle',stopReason:'end_turn'});
  assert.deepEqual(await says('7 of 7'),['Plan finished','7 of 7']);
  await looks('finished');
  await find('#input').fill('And the header?');
  await find('#send').click();
  await rows.filter({hasText:'Plan finished'}).waitFor({state:'detached'});
  assert.equal(await rows.count(),1);

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The plans stand above the field, follow the work and are there after a reload.');
})().catch(async error => {
  await failed?.();
  console.error(error);
  process.exit(1);
});
