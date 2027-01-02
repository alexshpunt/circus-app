// The view Statistics of the tab Tasks and the card Usage of a task: numbers, filters, groups, the order, the way to a task and
// back, the keyboard, a narrow panel, a fault, and an older Circus Core.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');

const shots = process.env.SHOTS,MINUTE = 60000;

async function check(page) {
  const app = appOf(page),tab = app.locator('.tasks-view'),key = name => tab.locator(`[data-key="${name}"]`);
  const shot = async name => shots && tab.screenshot({path:`${shots}/tasks-statistics-${name}.png`});
  const filter = tab.locator('.tasks-filter').filter({visible:true}),table = tab.locator('.task-statistics').first(),count = filter.locator('[role=status]');
  const values = name => table.locator('tr').filter({has:page.getByRole('rowheader',{name,exact:true})}).locator('td').allInnerTexts();
  const costs = async () => (await tab.locator('.view-row small.is-value').allInnerTexts()).map(text => Number(text.replace(/[$,]/g,'')));
  const choose = async (button, name) => {
    await filter.locator(button).click();
    await app.locator('.pop .pop-row').filter({hasText:name}).click();
  };
  const turn = async (...names) => {
    await filter.locator('.find-options').click();
    for (const name of names) await filter.locator('.find-settings label').filter({hasText:name}).click();
    await page.keyboard.press('Escape');
  };
  const overflows = () => tab.evaluate(view => [...view.querySelectorAll('.tasks-bar .button-plate,.tasks-filter-line>*,.tasks-chips,.tasks-page table,.tasks-page .view-row')].filter(one => one.offsetParent)
    .filter(one => one.getBoundingClientRect().right > one.parentElement.getBoundingClientRect().right + 1).map(one => one.className));
  async function open() {
    await app.locator('#projects').waitFor();
    await app.locator('#projects .row.topic').filter({has:page.locator('.name').getByText('Backend',{exact:true})}).first().locator('.primary').click();
    await app.locator('#plans .plan-task').click();
  }
  /** Six tasks with known numbers. The last one was only recorded, and the fourth one tells no cost. */
  const fill = () => page.evaluate(minute => {
    const {sampleTasks:samples} = window.runner,names = samples.tasks.filter(({status,project}) => status !== 'working' && project === 'Development').slice(0,6);
    const costs = [1,2,9,null,4,100],clocks = [10,20,90,30,50,.5];
    for (const [at,task] of names.entries()) Object.assign(task,{status:'done',priority:at < 2 ? 'high' : 'low'});
    samples.statistics = () => names.map(({number}, at) => ({number,started:new Date(Date.now() - at * 864e6 - clocks[at] * minute).toISOString(),ended:new Date(Date.now() - at * 864e6).toISOString(),
      clock_ms:clocks[at] * minute,worked_ms:clocks[at] * minute / 2,usage:[{agent:'pi',model:at % 2 ? 'small' : 'large',is_helper:false,input:1000 * (at + 1),cached:500,output:100,cost:costs[at],on_subscription:true}]}));
    samples.changed();
    return names.map(({number}) => number);
  },MINUTE);

  await open();
  const usage = tab.locator('.task-usage');
  await usage.scrollIntoViewIfNeeded();
  for (const text of ['Still in work','Clock time','of it the agent worked','of it from the cache','At API prices']) assert.match(await usage.innerText(),new RegExp(text));
  await shot('task');

  // The finished tasks count at first, and a task under one minute does not.
  const numbers = await fill();
  await key('view-statistics').click();
  await count.filter({hasText:/^5 of 6 tasks$/}).waitFor();
  assert.deepEqual(await values('Cost'),['$4.00','$3.00','$16.00']);
  assert.deepEqual(await values('Clock time'),['40 min','30 min','3 h 20 min']);
  assert.deepEqual(await values('Work time'),['20 min','15 min','1 h 40 min']);
  assert.deepEqual(await costs(),[9,4,2,1,NaN],'the unknown cost is the last one');
  assert.match(await tab.locator('.tasks-page').innerText(),/1 task under one minute does not count/);
  await shot('all');

  // A filter brings it back.
  await turn('Recorded afterwards');
  await count.filter({hasText:/^6 tasks$|^6 of 6 tasks$/}).waitFor();
  assert.equal((await values('Cost'))[2],'$116.00');
  await turn('Recorded afterwards','The last 30 days');
  await count.filter({hasText:/^3 of 6 tasks$/}).waitFor();
  await turn('The last 30 days','small');
  await count.filter({hasText:/^2 of 6 tasks$/}).waitFor();
  assert.deepEqual(await values('Cost'),['$2.00','$2.00','$2.00']);
  await turn('small');

  // Another order and the groups.
  await choose('[data-order]','Clock time');
  assert.deepEqual(await tab.locator('.view-row small.is-value').allInnerTexts(),['1 h 30 min','50 min','30 min','20 min','10 min']);
  await choose('[data-order]','Cost');
  await choose('[data-group]','Model');
  const groups = tab.locator('.tasks-page .fold-card>summary');
  assert.deepEqual((await groups.allInnerTexts()).slice(1).map(text => text.replace(/\s+/g,' ').trim()),['large 3 · avg. $4.67','small 2 · avg. $2.00']);
  await groups.nth(2).focus();
  await page.keyboard.press('Enter');
  await tab.locator('.view-row').first().waitFor();
  assert.equal(await tab.locator('.view-row').count(),2);
  await shot('model');

  // The way to a task and back, and the choice after a restart.
  await tab.locator('[data-key^=open-]').first().click();
  await usage.waitFor();
  assert.match(await usage.innerText(),/small/);
  await key('back').click();
  assert.equal(await tab.locator('.view-row').count(),2,'the group is still open');
  await app.locator('#divider').press('End');
  for (const width of [1100,760]) {
    await page.setViewportSize({width,height:900});
    await page.waitForTimeout(200);
    assert.deepEqual(await overflows(),[],'nothing leaves a panel in a window of ' + width);
    await shot('narrow-' + width);
  }
  await page.setViewportSize({width:1500,height:1000});
  // Chromium can lose what a page of a file stored a moment before a reload, so the check gives it back.
  const place = 'circus.task-filters',kept = await app.locator('body').evaluate((body, key) => localStorage.getItem(key),place);
  await page.addInitScript(([key,value]) => {
    try { localStorage.getItem(key) ?? localStorage.setItem(key,value); } catch {}
  },[place,kept]);
  await page.reload();
  await open();
  await fill();
  await key('view-statistics').click();
  await filter.locator('[data-group]').filter({hasText:'By model'}).waitFor();

  // A change comes by itself. No filter is a choice too, and a word that fits nothing has a way out.
  await page.evaluate(number => window.runner.sampleTasks.changed(number,{status:'canceled'}),numbers[2]);
  await count.filter({hasText:/^4 of 6 tasks$/}).waitFor();
  await filter.getByRole('button',{name:/Done/}).click();
  await count.filter({hasText:/^5 of 6 tasks$/}).waitFor();
  await filter.locator('input').first().fill('bicycle');
  await tab.getByText('No task fits the filter.').waitFor();
  await filter.locator('.clear').click();
  await table.waitFor();

  // Without values, and with a Circus Core that does not know them.
  await page.evaluate(() => {
    window.runner.sampleTasks.statistics = () => [];
    window.runner.sampleTasks.changed();
  });
  await tab.getByText('No task has values yet.').waitFor();
  await page.evaluate(() => {
    delete window.runner.sampleTasks.statistics;
    window.runner.sampleTasks.changed();
  });
  await key('view-statistics').waitFor({state:'hidden'});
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
      if (shots) await page.screenshot({path:`${shots}/tasks-statistics-failed.png`});
      throw error;
    }
    assert.deepEqual(errors,[]);
    console.log('The view Statistics counts, filters, groups and sorts, and the page of a task shows its usage.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
