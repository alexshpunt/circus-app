// The levels of the tab Tasks: the milestones with their progress, the page of one, the epics with their tasks, the way up, and
// a Circus Core that has no milestones.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const uneven = require('./lib/gaps.cjs');

const shots = process.env.SHOTS;
async function shot(page, name) {
  if (!shots) return;
  for (const [look,theme] of [['dark','ink'],['light','paper']]) {
    for (const place of [page,appOf(page)]) await place.locator('html').first().evaluate((root, theme) => {root.dataset.theme = theme},theme);
    await page.waitForTimeout(300);
    await page.screenshot({path:`${shots}/milestones-${name}-${look}.png`});
  }
}

/** The columns of the rows that show now: each one has one place, and all buttons to a chat have one size. */
const columnsOf = tab => tab.evaluate(view => {
  const placesOf = (names, placeOf) => [...new Set([...view.querySelectorAll(names)].filter(one => one.checkVisibility()).map(one => placeOf(one.getBoundingClientRect(),one)))];
  return {row:placesOf('.task-row',({right}) => Math.round(right)),chat:placesOf('.chat-button',({right,width,height}) => [Math.round(right),width,height].join(' ')),
    icon:placesOf('.task-progress>.ico',({left,width}) => Math.round(left) + ' ' + Math.round(width)),bar:placesOf('.task-progress>.work-bar',({left,width}) => Math.round(left) + ' ' + Math.round(width)),number:placesOf('.task-progress>span:last-child',({right}) => Math.round(right)),
    arrow:placesOf('.row-arrow',({left}, one) => Math.round(left - one.previousElementSibling.getBoundingClientRect().right))};
});
async function sameColumns(tab, where) {
  const columns = await columnsOf(tab);
  // A narrow list has no room for the icons.
  if (!columns.icon.length) delete columns.icon;
  for (const [name,places] of Object.entries(columns)) assert.equal(places.length,1,`${where}: the column ${name} has one place, not ${places.join(' and ')}`);
}

async function check(page) {
  const app = appOf(page),tab = app.locator('.tasks-view'),view = name => tab.getByRole('radio',{name});
  const title = tab.locator('.task-title'),back = tab.locator('[data-key=back]'),way = tab.locator('.breadcrumbs button:visible'),row = number => tab.locator(`[data-key="row-${number}"]`);
  const open = number => tab.locator(`[data-key="open-${number}"]`).click();
  const milestone = name => tab.locator('.milestone-row').filter({hasText:name}),titled = text => title.getByText(text,{exact:true}).waitFor();
  const even = async () => assert.deepEqual((await app.locator('body').evaluate(uneven)).problems,[]);
  await app.locator('#projects').waitFor();
  await app.locator('#projects .row.topic').filter({has:page.locator('.name').getByText('Backend',{exact:true})}).first().locator('.primary').click();
  await app.locator('#plans .plan-task').click();
  await titled('A retry never charges a card twice');
  await page.evaluate(() => window.runner.sampleTasks.grow());

  // The overview has the state, the date and the progress of each one, in the order of the user.
  await view('Milestones').click();
  await milestone('Launch in Spain').waitFor();
  assert.deepEqual(await tab.locator('.card-name').allTextContents(),['In progress','Planned','Finished']);
  assert.match(await milestone('Checkout 2.4').innerText(),/Due .*\n[\s\S]*\d+ of \d+ done\n?\s*\d+ in progress/);
  assert.match(await milestone('The warehouse').locator('small').innerText(),/^Was due /);
  assert.ok(await milestone('Checkout 2.3').isHidden(),'the finished ones are closed');
  await even();
  await shot(page,'all');

  // One milestone: its description, its epics with their tasks and the other tasks.
  const top = await milestone('Checkout 2.4').boundingBox();
  await milestone('Checkout 2.4').click();
  await row('DEV-41').waitFor();
  assert.ok(await row('DEV-14').isVisible(),'a press on a milestone shows its epics and tasks');
  assert.deepEqual(await milestone('Checkout 2.4').boundingBox(),top,'the row does not move');
  await even();
  await shot(page,'unfolded');
  await milestone('Checkout 2.4').click();
  assert.ok(await row('DEV-41').isHidden());
  await milestone('Checkout 2.4').press('Tab');
  await page.keyboard.press('Enter');
  await titled('Checkout 2.4');
  assert.ok(await tab.getByText('a payment that times out ends in one charge').isVisible());
  const epic = tab.locator('.card-body>.row-fold').filter({has:page.locator('[data-key="row-DEV-41"]')});
  assert.match(await row('DEV-41').getAttribute('title'),/Epic, 4 of 9 tasks done/);
  assert.ok(await row('DEV-14').isVisible(),'an epic in progress shows its tasks');
  await row('DEV-41').click();
  assert.ok(await row('DEV-14').isHidden());
  await row('DEV-41').press('ArrowRight');
  assert.ok(await row('DEV-14').isVisible(),'the keys open an epic as in a tree');
  await even();
  await shot(page,'one');

  // Each step back leads to the place before.
  await open('DEV-41');
  await titled('Payments survive a bad connection');
  assert.deepEqual(await way.evaluateAll(all => all.map(({title}) => title)),['Milestone: Checkout 2.4']);
  await open('DEV-14');
  await titled('A retry never charges a card twice');
  assert.deepEqual(await way.evaluateAll(all => all.map(({title}) => title)),['Milestone: Checkout 2.4','Epic: Payments survive a bad connection (DEV-41)']);
  assert.equal(await tab.locator('.task-facts').getByText('Checkout 2.4').count(),0,'the milestone stands once on the page');
  await even();
  await shot(page,'task');
  await way.first().click();
  await titled('Checkout 2.4');
  for (const place of ['A retry never charges a card twice','Payments survive a bad connection','Checkout 2.4']) {
    await back.click();
    await titled(place);
  }
  await page.keyboard.press('Escape');
  await milestone('Launch in Spain').waitFor();

  // The tasks without a milestone are one press away.
  await tab.locator('[data-key=loose]').click();
  assert.ok(await row('DEV-101').isVisible());
  await open('loose');
  assert.equal(await view('All tasks').getAttribute('aria-checked'),'true');
  assert.ok((await tab.locator('.tasks-chips').innerText()).includes('No milestone'));
  await tab.getByRole('button',{name:'Clear all'}).click();

  // With all tasks the parts stand below their epic. A filter names the epic at each of them.
  assert.ok(await epic.locator('.row-inside').locator('[data-key="row-DEV-14"]').isVisible());
  await sameColumns(tab,'All tasks');
  await shot(page,'list');
  await tab.getByLabel('Filter tasks').fill('bad connection');
  await tab.locator('.tasks-filter [role=status]').getByText(/^10 of/).waitFor();
  assert.equal(await row('DEV-14').locator('small').innerText(),'Payments survive a bad connection');
  await shot(page,'filter');
  await tab.getByRole('button',{name:'Clear',exact:true}).click();

  // A task without parts tells what it is about: its text has a cap, and its steps follow. It stays open after a page and a restart.
  await row('DEV-14').click();
  const peek = tab.locator('.task-peek');
  await peek.locator('.task-steps').last().waitFor();
  assert.ok((await peek.boundingBox()).height < 340);
  await even();
  await shot(page,'peek');
  await open('DEV-14');
  await titled('A retry never charges a card twice');
  await back.click();
  await peek.locator('.task-steps').last().waitFor();
  assert.ok(await page.evaluate(() => JSON.parse(localStorage.getItem('circus.task-folds')).some(([key,isOpen]) => key === 'fold-DEV-14' && isOpen)));
  await row('DEV-14').click();
  assert.ok(await peek.isHidden());

  await app.locator('#divider').press('End');
  await page.waitForTimeout(300);
  await sameColumns(tab,'A narrow list');
  await shot(page,'list-narrow');
  await app.locator('#divider').press('Home');

  // In a narrow panel the number stays whole, and the milestone shows its flag.
  await open('DEV-14');
  await titled('A retry never charges a card twice');
  await app.locator('#divider').press('End');
  await page.waitForTimeout(300);
  await shot(page,'narrow');
  const [number,frame] = await Promise.all([tab.locator('.task-number'),tab].map(place => place.boundingBox()));
  assert.ok(number.x + number.width <= frame.x + frame.width,'the number is cut');
  assert.ok(await way.count() >= 1,'the way up is there');
  await app.locator('#divider').press('Home');

  // A finished epic does not hide its open task, and a removed milestone closes its page.
  await view('All tasks').click();
  await page.evaluate(() => window.runner.sampleTasks.changed('DEV-41',{status:'done'}));
  await tab.locator('.tasks-page>.fold-card').first().locator('[data-key="row-DEV-14"]').waitFor();
  await view('Milestones').click();
  await open(await milestone('Launch in Spain').getAttribute('data-key'));
  await titled('Launch in Spain');
  await page.evaluate(() => {
    const samples = window.runner.sampleTasks;
    samples.milestones = samples.milestones.filter(({name}) => name !== 'Launch in Spain');
    samples.changed();
  });
  await milestone('Checkout 2.4').waitFor();
  assert.equal(await milestone('Launch in Spain').count(),0);
  await page.evaluate(() => {
    const samples = window.runner.sampleTasks;
    samples.milestones = [];
    samples.changed();
  });
  await tab.getByText('Product launch has no milestones yet. Ask an agent to make one.').waitFor();

  // An older Circus Core tells nothing about them, so the view goes away.
  await page.evaluate(() => {
    const samples = window.runner.sampleTasks;
    samples.milestones = undefined;
    samples.changed();
  });
  await view('Milestones').waitFor({state:'detached'});
  assert.equal(await view('All tasks').getAttribute('aria-checked'),'true');
  await open('DEV-14');
  await tab.locator('.task-facts').getByText('Checkout 2.4').waitFor();
  assert.ok(await tab.locator('.breadcrumbs').isHidden());
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH}),errors = [];
  try {
    const page = await browser.newPage({viewport:{width:1500,height:1000},reducedMotion:'reduce'});
    page.setDefaultTimeout(10000);
    page.on('pageerror',error => errors.push(error.stack ?? error.message));
    await page.goto(pathToFileURL('prototype.html').href + '#projects');
    try {
      await check(page);
    } catch (error) {
      if (shots) await page.screenshot({path:`${shots}/milestones-failed.png`});
      throw error;
    }
    assert.deepEqual(errors,[]);
    console.log('The milestones and epics show their progress, and each task leads up to them and back.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
