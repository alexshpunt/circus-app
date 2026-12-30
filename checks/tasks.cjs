// The tab Tasks: the task of the chat, the list of the project, the way to a chat and back, the live changes, the search and
// the steps above the message field.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const uneven = require('./lib/gaps.cjs');

const errors = [],shots = process.env.SHOTS;
async function shot(page, name) {
  if (!shots) return;
  const places = [page,appOf(page)];
  for (const [look,theme] of [['dark','ink'],['light','paper']]) {
    await Promise.all(places.map(place => place.locator('html').first().evaluate((root, theme) => {root.dataset.theme = theme},theme)));
    await page.waitForTimeout(300);
    await page.screenshot({path:`${shots}/tasks-${name}-${look}.png`});
  }
}
/** The font of an element as [size, line height]. */
const fontOf = place => place.evaluate(element => {
  const {fontSize,lineHeight} = getComputedStyle(element);
  return [fontSize,lineHeight];
});
const boxOf = place => place.evaluate(element => {
  const {left,top,height} = element.getBoundingClientRect();
  return {left,middle:top + height / 2};
});

async function checkPrototype(page) {
  const app = appOf(page),tree = app.locator('#projects'),find = selector => app.locator(selector);
  const tab = find('.tasks-view'),card = name => tab.locator('.fold-card').filter({has:page.locator('.card-name').getByText(name,{exact:true})});
  const names = () => tab.locator('.card-name').allTextContents(),row = number => tab.locator(`[data-key="row-${number}"]`);
  const open = async name => {
    await tree.locator('.row.topic,.row').filter({has:page.locator('.name').getByText(name,{exact:true})}).first().locator('.primary').click();
    await app.locator('#paneTitle').filter({hasText:name}).waitFor();
  };
  const change = (number, facts) => page.evaluate(([number,facts]) => window.runner.sampleTasks.changed(number,facts),[number,facts]);
  await tree.waitFor();
  await open('Backend');

  // The head has the task, and the row above the field has its steps.
  const button = find('#taskButton');
  await button.waitFor();
  assert.equal(await button.textContent(),'DEV-14 A retry never charges a card twice');
  const plan = find('#plans .field-row'),head = plan.locator('summary');
  await head.filter({hasText:'4 of 6'}).waitFor();
  assert.match(await head.innerText(),/To-do[^]*Test two requests at the same time/);
  await head.click();
  const body = await fontOf(find('.tasks-view').first());
  assert.deepEqual(await fontOf(plan.locator('.md').first()),body,'a step has the body text');
  assert.deepEqual(await fontOf(plan.locator('.field-row-name')),body);
  const icons = await plan.locator('.plan-steps>li').evaluateAll(all => all.map(step => {
    const middle = node => {const {top,height} = node.getBoundingClientRect();return top + height / 2};
    return Math.abs(middle(step.querySelector('svg')) - middle(step.querySelector('.md')));
  }));
  assert.ok(icons.every(gap => gap <= .75),'an icon stands in the middle of its line: ' + icons);
  assert.ok(Math.abs((await boxOf(plan.locator('.plan-steps .md').first())).left - (await boxOf(plan.locator('.field-row-name'))).left) <= .75,'a step begins below the name of the card');
  await shot(page,'to-do');
  await head.click();

  // The task of the chat, with all that is in it.
  await button.click();
  await card('Log').waitFor();
  assert.deepEqual(await names(),['Description','State','To-do','Findings','Deviations','Verification','Linked tasks','Log']);
  assert.equal(await tab.locator('.fold-card:not([open])').count(),0);
  assert.equal(await tab.locator('input,textarea,select').count(),0,'the tab has no fields');
  assert.deepEqual((await find('body').evaluate(uneven)).problems,[]);
  await shot(page,'mine');

  // The list of the project, and only of this one.
  await tab.getByRole('radio',{name:'All tasks'}).click();
  assert.deepEqual(await names(),['In progress','Next','Backlog','Done']);
  assert.equal(await row('KIT-1').count(),0);
  assert.equal(await tab.locator('[data-key="agent-DEV-14"]').textContent(),'This chat');
  assert.deepEqual((await find('body').evaluate(uneven)).problems,[]);
  await shot(page,'all');
  await row('DEV-15').click();
  await card('Linked tasks').waitFor();
  assert.deepEqual(await names(),['Description','To-do','Linked tasks','Log'],'an empty section does not show');
  await tab.locator('[data-key="link-DEV-14"]').click();
  await card('State').waitFor();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await row('DEV-15').waitFor();
  assert.equal(await row('DEV-15').evaluate(element => element === document.activeElement),true,'the way back leads to the row');

  // A change of an agent keeps the focus, also when the row moves to another group.
  await change('DEV-15',{status:'backlog',title:'Retries for slow connections'});
  await card('Backlog').locator('summary').filter({hasText:'3'}).waitFor();
  await card('Backlog').locator('summary').click();
  await row('DEV-15').filter({hasText:'Retries for slow'}).waitFor();
  await row('DEV-15').focus();
  await change('DEV-15',{status:'next'});
  await card('Next').locator('[data-key="row-DEV-15"]').waitFor();
  assert.equal(await row('DEV-15').evaluate(element => element === document.activeElement),true);

  // The search has the texts of all tasks of the project.
  await find('#findPanel').click();
  await find('.panel-search input').fill('Germany');
  await find('.panel-search .view-row').filter({hasText:'DEV-16'}).click();
  await tab.locator('.task-title').filter({hasText:'The receipt shows'}).waitFor();

  // A press on the agent of a task goes to its chat.
  await tab.getByRole('radio',{name:'All tasks'}).click();
  await tab.locator('[data-key="agent-DEV-12"]').click();
  await app.locator('#paneTitle').filter({hasText:'Release notes'}).waitFor();
  await button.filter({hasText:'DEV-12'}).waitFor();
  // The task becomes free. Then a finished one stays in the view of its chat.
  await change('DEV-12',{chat:null,status:'next'});
  await button.waitFor({state:'hidden'});
  await open('Backend');
  await tab.getByRole('radio',{name:'All tasks'}).click();
  await row('DEV-12').waitFor();
  assert.equal(await tab.locator('[data-key="agent-DEV-12"]').count(),0,'a free task has no agent, in the other chat too');
  await change('DEV-14',{chat:null,status:'done'});
  await button.waitFor({state:'hidden'});
  await tab.getByRole('radio',{name:'This chat'}).click();
  await tab.locator('.task-signs').filter({hasText:'Done'}).waitFor();
  assert.equal(await plan.count(),0,'the steps leave with the task');

  // A chat without a task has its own steps.
  await open('Website');
  await head.filter({hasText:'1 of 3'}).waitFor();
}

/** The app with a host that has tasks, one that is too old, and one with a fault. */
async function checkApp(page) {
  const app = appOf(page),find = selector => app.locator(selector),tab = find('.tasks-view');
  await openWithDisks(page,{disks:{'':createDisk('/home/ada/shop',{'readme.md':'# Shop'})},reply:'The shop runs.'});
  await openChat(page,{title:'Shop',session:'shop',folder:'/home/ada/shop'});
  await find('#chat .reply').first().waitFor();
  const tell = steps => page.evaluate(steps => tellTasks(steps),steps);
  const plan = find('#plans .field-row summary');
  // The own plan of the agent shows until the chat has steps in Circus.
  await page.evaluate(() => window.tell('shop',{sessionUpdate:'plan_update',plan:{type:'items',planId:'main',entries:[{content:'Plan of the agent',status:'in_progress'}]}}));
  await plan.filter({hasText:'Plan of the agent'}).waitFor();
  await tell([{number:1,text:'Step in Circus',state:'now'}]);
  await plan.filter({hasText:'Step in Circus'}).waitFor();
  assert.equal(await plan.count(),1);
  await tell([]);
  await plan.filter({hasText:'Plan of the agent'}).waitFor();
  await page.evaluate(() => tellTasks([],404));
  await page.keyboard.press('Control+j');
  await find('#docNew').getByText('Tasks',{exact:true}).click();
  await tab.getByText('has no tasks yet. They show here after its update').waitFor();
  await page.evaluate(() => tellTasks([],500));
  await page.evaluate(() => tellTasks([]));
  await tab.getByText('This chat has no task').waitFor();
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    for (const [check,address] of [[checkPrototype,pathToFileURL('prototype.html').href + '#projects'],[checkApp]]) {
      const page = await browser.newPage({viewport:{width:1500,height:1000},reducedMotion:'reduce'});
      page.setDefaultTimeout(10000);
      page.on('pageerror',error => errors.push(error.stack ?? error.message));
      if (address) await page.goto(address);
      try {
        await check(page);
      } catch (error) {
        if (shots) await page.screenshot({path:`${shots}/tasks-failed-${check.name}.png`});
        throw error;
      }
      await page.close();
    }
    assert.deepEqual(errors,[]);
    console.log('The tab shows the task of the chat and those of its project, and follows the agents.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error,errors.join('\n'));
  process.exitCode = 1;
});
