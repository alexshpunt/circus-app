// The tab Tasks: the task of the chat, the list of the project, the way to a chat and back, the live changes, the search and
// the steps above the message field.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf,putGuideAway} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const uneven = require('./lib/gaps.cjs');

const PROTOTYPE = pathToFileURL('prototype.html').href + '#projects';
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

/** Words, filters and groups: several at once, counts, chips, and what stays. */
async function filterTasks({page,tab,names,row,card,find}) {
  const field = tab.getByLabel('Filter tasks'),options = tab.getByTitle('Choose filters'),count = tab.locator('.tasks-filter [role=status]'),chips = tab.locator('.tasks-chips .minibtn');
  const pick = name => tab.locator('.find-settings label').filter({hasText:name}),counted = text => count.getByText(text,{exact:true}).waitFor();
  const group = async name => {
    await tab.locator('[data-group]').click();
    await find('.pop .pop-row').filter({hasText:name}).click();
  };
  await counted('9 tasks');
  await field.fill('retry');
  await counted('1 of 9 tasks');
  await field.fill('nothing like this');
  await tab.getByText('No task fits the filter.').waitFor();
  await tab.getByRole('button',{name:'Show all tasks'}).click();
  await counted('9 tasks');

  await options.click();
  assert.match(await pick('No milestone').innerText(),/4$/);
  await pick('Checkout 2.4').click();
  assert.match(await pick('High').innerText(),/1$/,'a count follows the other filters');
  await pick('High').click();
  await pick('Medium').click();
  await counted('3 of 9 tasks');
  await shot(page,'filter-open');
  await page.keyboard.press('Escape');
  assert.equal(await tab.locator('.find-settings').isVisible(),false);
  assert.deepEqual(await chips.allInnerTexts(),['High priority','Medium priority','Checkout 2.4']);
  assert.deepEqual((await find('body').evaluate(uneven)).problems,[]);
  await chips.first().click();
  await counted('2 of 9 tasks');
  await group('Milestone');
  assert.deepEqual(await names(),['Checkout 2.4']);
  await shot(page,'filter');

  // The choice comes back with the view. The task that is open has no field over it.
  await tab.locator('[data-key="open-DEV-16"]').click();
  await card('Description').waitFor();
  assert.equal(await field.isVisible(),false);
  await page.keyboard.press('Escape');
  await counted('2 of 9 tasks');
  await tab.getByRole('button',{name:'Clear all'}).click();
  await counted('9 tasks');
  assert.deepEqual(await names(),['Checkout 2.4','No milestone','Done']);
  await group('Priority');
  assert.deepEqual(await names(),['Urgent','High','Medium','Low','Done']);
  await field.fill('kitchen');
  await field.press('Escape');
  await counted('9 tasks');
  await group('Status');
  assert.deepEqual(await names(),['In progress','Next','Backlog','Done']);
}

async function checkPrototype(page) {
  const app = appOf(page),tree = app.locator('#projects'),find = selector => app.locator(selector);
  const tab = find('.tasks-view'),card = name => tab.locator('.fold-card').filter({has:page.locator('.card-name').getByText(name,{exact:true})});
  const names = () => tab.locator('.card-name').allTextContents(),row = number => tab.locator(`[data-key="row-${number}"]`);
  const openTask = number => tab.locator(`[data-key="open-${number}"]`).click();
  const open = async name => {
    await tree.locator('.row.topic,.row').filter({has:page.locator('.name').getByText(name,{exact:true})}).first().locator('.primary').click();
    await app.locator('#paneTitle').filter({hasText:name}).waitFor();
  };
  const change = (number, facts) => page.evaluate(([number,facts]) => window.runner.sampleTasks.changed(number,facts),[number,facts]);
  await tree.waitFor();
  await open('Backend');

  // The row above the field has the task and its steps, and the task stands nowhere else.
  const button = find('#plans .plan-task');
  await button.waitFor();
  assert.deepEqual(await button.locator('span:not(.ico)').allTextContents(),['DEV-14','A retry never charges a card twice']);
  assert.equal(await find('#chatHeader').getByText('DEV-14').count(),0);
  const plan = find('#plans .field-row'),head = plan.locator('>summary');
  await head.filter({hasText:'4 of 6'}).waitFor();
  assert.match(await head.innerText(),/To-do[^]*Test two requests at the same time/);
  await head.click();
  await plan.locator('.steps-done>summary').filter({hasText:'4 done'}).click();
  const body = await fontOf(find('.tasks-view').first());
  assert.deepEqual(await fontOf(plan.locator('.md').first()),body,'a step has the body text');
  assert.deepEqual(await fontOf(plan.locator('.field-row-name')),body);
  assert.deepEqual(await fontOf(find('.term-call span:not(.ico)').first()),body,'the row of the terminals has the body text');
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
  assert.equal(await tab.locator('input,textarea,select').filter({visible:true}).count(),0,'a task has no fields');
  assert.deepEqual((await find('body').evaluate(uneven)).problems,[]);
  // The finished steps are one line here too, and it stays open after a change of the task.
  const fold = card('To-do').locator('.steps-done>summary'),finished = card('To-do').locator('.is-done');
  assert.equal((await fold.innerText()).trim(),'4 done');
  assert.equal(await finished.first().isVisible(),false);
  await shot(page,'mine');
  await fold.click();
  await finished.first().waitFor();
  await change('DEV-14',{priority:'low'});
  await tab.locator('.task-signs').filter({hasText:'Low'}).waitFor();
  assert.equal(await finished.first().isVisible(),true);
  await change('DEV-14',{priority:'urgent'});
  await fold.click();

  // The list of the project, and only of this one.
  await tab.getByRole('radio',{name:'All tasks'}).click();
  assert.deepEqual(await names(),['In progress','Next','Backlog','Done']);
  assert.equal(await row('KIT-1').count(),0);
  const own = tab.locator('[data-key="agent-DEV-14"]');
  assert.deepEqual([await own.getAttribute('title'),await own.getAttribute('aria-current')],['This chat works on it','true']);
  assert.deepEqual((await find('body').evaluate(uneven)).problems,[]);
  await shot(page,'all');
  await openTask('DEV-15');
  await card('Linked tasks').waitFor();
  assert.deepEqual(await names(),['Description','To-do','Linked tasks','Log'],'an empty section does not show');
  await tab.locator('[data-key="link-DEV-14"]').click();
  await tab.locator('.task-peek .task-steps').last().waitFor();
  await openTask('link-DEV-14');
  await card('State').waitFor();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await row('DEV-15').waitFor();
  assert.equal(await tab.locator('[data-key="open-DEV-15"]').evaluate(element => element === document.activeElement),true,'the way back leads to the row');

  await filterTasks({page,tab,names,row,card,find});

  // A change of an agent keeps the focus, also when the row moves to another group.
  await change('DEV-15',{status:'backlog',title:'Retries for slow connections'});
  await card('Backlog').locator('summary').filter({hasText:'3'}).waitFor();
  await card('Backlog').locator('summary').click();
  await row('DEV-15').filter({hasText:'Retries for slow'}).waitFor();
  await row('DEV-15').focus();
  await change('DEV-15',{status:'next'});
  await card('Next').locator('[data-key="row-DEV-15"]').waitFor();
  assert.equal(await row('DEV-15').evaluate(element => element === document.activeElement),true);

  // A task tells about its copy in Linear.
  await openTask('DEV-15');
  await change('DEV-15',{linear:{url:'https://linear.app/shop/issue/SHO-9',copied:null,fault:'The title is too long'}});
  await tab.getByText('Linear did not take the last change: The title is too long').waitFor();
  await change('DEV-15',{linear:{url:'https://linear.app/shop/issue/SHO-9',copied:new Date().toISOString(),fault:null}});
  await tab.getByText(/^Copied to Linear, /).waitFor();
  await page.keyboard.press('Escape');
  await row('DEV-15').waitFor();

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

/** The row above the message field names the task of its steps and opens it. */
async function checkRow(page) {
  const app = appOf(page),find = selector => app.locator(selector),tree = find('#projects'),tab = find('.tasks-view'),row = find('#plans .field-row'),task = row.locator('.plan-task');
  const change = (number, facts) => page.evaluate(([number,facts]) => window.runner.sampleTasks.changed(number,facts),[number,facts]);
  const open = async name => {
    await tree.locator('.row.topic').filter({has:page.locator('.name').getByText(name,{exact:true})}).first().locator('.primary').click();
    await find('#paneTitle').filter({hasText:name}).waitFor();
  };
  const even = async () => assert.deepEqual((await find('body').evaluate(uneven)).problems,[]);
  const titled = words => tab.locator('.task-title').filter({hasText:words}).waitFor();
  await tree.waitFor();
  await open('Backend');

  // The panel is closed, and the press opens only the task and not the steps.
  await task.filter({hasText:'DEV-14'}).waitFor();
  assert.equal(await task.innerText().then(text => text.replace(/\s+/g,' ')),'DEV-14 A retry never charges a card twice');
  const [number,title] = await task.locator('span:not(.ico)').evaluateAll(all => all.map(part => {
    const range = document.createRange();
    range.selectNodeContents(part);
    return {left:part.getBoundingClientRect().left,right:range.getBoundingClientRect().right};
  }));
  assert.ok(title.left - number.right <= 8,'the title stands next to the number');
  await even();
  await shot(page,'row');
  await task.click();
  await titled('A retry never charges');
  assert.equal(await row.evaluate(({open}) => open),false);
  await even();
  await shot(page,'row-narrow');
  // The panel shows something else.
  await tab.getByRole('radio',{name:'All tasks'}).click();
  await task.focus();
  await page.keyboard.press('Enter');
  await titled('A retry never charges');

  // A task without steps keeps the row, and the focus stays when the first step comes.
  const {todo} = await page.evaluate(() => window.runner.sampleTasks.tasks.find(({number}) => number === 'DEV-14'));
  await task.focus();
  await change('DEV-14',{todo:[]});
  await row.filter({hasText:'No steps yet'}).waitFor();
  await even();
  await shot(page,'row-empty');
  assert.equal(await task.evaluate(button => button === document.activeElement),true);
  await change('DEV-14',{todo});
  await row.filter({hasText:'4 of 6'}).waitFor();
  assert.equal(await task.evaluate(button => button === document.activeElement),true);

  // A helper has the task of its owner until it has one of its own.
  await tree.locator('.fold[title*="helpers of Backend"]').click();
  await open('Retry tests');
  await task.filter({hasText:'Owner’s'}).filter({hasText:'DEV-14'}).waitFor();
  await row.filter({hasText:'No steps yet'}).waitFor();
  await even();
  await shot(page,'row-helper');
  await task.click();
  await titled('A retry never charges');
  await change('DEV-17',{status:'working',chat:{name:'Retry tests',agent:'codex',session:'Retry tests'}});
  await task.filter({hasText:'DEV-17'}).waitFor();
  assert.equal(await task.getByText('Owner’s').count(),0);

  // Without a task the steps belong to the chat. They go with it into the task that it takes, and the row never loses them.
  await open('Website');
  await row.filter({hasText:'Only this chat'}).filter({hasText:'1 of 3'}).waitFor();
  assert.equal(await task.count(),0);
  await even();
  await shot(page,'row-own');
  await row.evaluate(row => {
    window.shownRows = [];
    new MutationObserver(() => window.shownRows.push(document.querySelector('#plans').innerText.replace(/\s+/g,' '))).observe(row.parentElement,{childList:true,subtree:true,characterData:true});
  });
  await page.evaluate(() => {
    const samples = window.runner.sampleTasks,todo = samples.own.Website;
    samples.own.Website = [];
    samples.changed('DEV-11',{status:'working',todo,chat:{name:'Website',agent:'codex',session:'Website'}});
  });
  await task.filter({hasText:'DEV-11'}).waitFor();
  assert.equal(await row.getByText('Only this chat').count(),0);
  assert.ok((await row.evaluate(() => window.shownRows)).every(text => text.includes('1 of 3')),'the steps stay in view');
}

/** A press starts a chat on a free task, and the task can become free again. */
async function checkStart(page) {
  const app = appOf(page),find = selector => app.locator(selector),tree = find('#projects'),tab = find('.tasks-view'),title = find('#paneTitle');
  const start = tab.getByRole('button',{name:'Start work'}),row = number => tab.locator(`[data-key="row-${number}"]`);
  const open = number => tab.locator(`[data-key="open-${number}"]`).click();
  await tree.waitFor();
  await tree.locator('.row.topic').filter({has:page.locator('.name').getByText('Backend',{exact:true})}).locator('.primary').click();
  await title.filter({hasText:'Backend'}).waitFor();
  await find('#plans .plan-task').click();
  await tab.locator('.task-title').waitFor();
  assert.equal(await start.count(),0,'a task with a chat has no button');
  await tab.getByRole('radio',{name:'All tasks'}).click();
  await open('DEV-15');
  await start.waitFor();
  assert.equal(await tab.locator('.task-start').innerText().then(text => text.replace(/\s+/g,' ')),'Start work Waits for DEV-14');
  assert.deepEqual((await find('body').evaluate(uneven)).problems,[]);
  await shot(page,'start');
  // Two presses make one chat.
  await start.evaluate(button => {button.click();button.click()});
  await title.filter({hasText:'DEV-15: Turn retries on again'}).waitFor();
  await find('#plans .plan-task').filter({hasText:'DEV-15'}).waitFor();
  await find('#chat').getByText('Work on the task DEV-15').waitFor();
  assert.match(await page.locator('iframe:visible').getAttribute('title'),/Claude/,'the agent of the button starts');
  const chats = tree.locator('.row.topic',{hasText:'DEV-15'});
  assert.equal(await chats.count(),1);
  assert.equal(await page.evaluate(() => window.runner.sampleTasks.tasks.find(({number}) => number === 'DEV-15').status),'working');
  await shot(page,'started');

  // The task becomes free, and its button is there at once.
  await find('#plans .plan-task').click();
  await page.evaluate(() => window.runner.sampleTasks.changed('DEV-15',{chat:null,status:'next'}));
  await tab.getByRole('radio',{name:'All tasks'}).click();
  await open('DEV-15');
  await start.waitFor();
  await page.keyboard.press('Escape');
  await row('DEV-16').click({button:'right'});
  await app.getByRole('menuitem',{name:'Start work'}).click();
  await title.filter({hasText:'DEV-16: The receipt'}).waitFor();
  await find('#plans .plan-task').filter({hasText:'DEV-16'}).waitFor();
}

/** A chat outside of a project, a clown and two chats side by side. */
async function checkPlaces(page) {
  const app = appOf(page),tree = app.locator('#projects'),dialog = tree.locator('dialog'),tab = app.locator('.tasks-view');
  const names = () => tab.locator('.card-name').allTextContents(),row = number => tab.locator(`[data-key="row-${number}"]`);
  const open = number => tab.locator(`[data-key="open-${number}"]`).click();
  const chatRow = name => tree.locator('.row.topic').filter({has:page.locator('.name').getByText(name,{exact:true})});
  const showAll = async () => {
    await page.keyboard.press('Control+j');
    await app.locator('#docNew').getByText('Tasks',{exact:true}).click();
    await tab.getByRole('radio',{name:'All tasks'}).click();
  };
  await tree.waitFor();
  await chatRow('Morning photo walk').locator('.primary').click();
  await app.locator('#paneTitle').filter({hasText:'Morning photo walk'}).waitFor();
  await showAll();
  await row('TASK-1').waitFor();
  assert.deepEqual(await tab.locator('[data-key^="row-"]').evaluateAll(all => all.map(({dataset}) => dataset.key)),['row-TASK-1']);
  await shot(page,'outside');

  await putGuideAway(app);
  await tree.getByRole('button',{name:'New clown',exact:true}).click();
  await dialog.locator('#new-name').fill('Pip');
  await dialog.locator('#new-task').fill('Look after my notes');
  await dialog.getByRole('button',{name:'Create'}).click();
  await app.locator('#chat').getByText('Look after my notes').waitFor();
  await showAll();
  await row('KIT-1').waitFor();
  assert.deepEqual(await names(),['Development','Kitchen','No project','Done']);
  await shot(page,'clown');
}

/** Two chats of one group: both show a change at once. */
async function checkBeside(page) {
  const row = name => page.locator('#projects .row.topic').filter({has:page.getByText(name,{exact:true})});
  const chat = name => page.frameLocator(`iframe[title^="${name}"]`);
  await page.locator('#projects').waitFor();
  await row('Backend').locator('.primary').click();
  // The tree can draw its rows anew while a chat loads.
  let from;
  while (!from) from = await row('Release notes').locator('.name').boundingBox();
  const area = await page.locator('.panes').boundingBox();
  await page.mouse.move(from.x + 10,from.y + 8);
  await page.mouse.down();
  await page.mouse.move(from.x + 20,from.y + 14);
  await page.mouse.move(area.x + area.width * .95,area.y + area.height / 2,{steps:4});
  await page.mouse.up();
  for (const name of ['Backend','Release notes']) await chat(name).locator('#plans .plan-task').waitFor();
  await page.evaluate(() => {
    window.runner.sampleTasks.changed('DEV-14',{title:'One charge for each order'});
    window.runner.sampleTasks.changed('DEV-12',{title:'Pricing page'});
  });
  await chat('Backend').locator('#plans .plan-task').filter({hasText:'One charge for each order'}).waitFor();
  await chat('Release notes').locator('#plans .plan-task').filter({hasText:'Pricing page'}).waitFor();
}

/** The app with a host that has tasks, one that is too old, and one with a fault. */
async function checkApp(page) {
  const app = appOf(page),find = selector => app.locator(selector),tab = find('.tasks-view');
  await openWithDisks(page,{disks:{'':createDisk('/home/ada/shop',{'readme.md':'# Shop'})},reply:'The shop runs.'});
  await openChat(page,{title:'Shop',session:'shop',folder:'/home/ada/shop'});
  await find('#chat .reply').first().waitFor();
  const tell = steps => page.evaluate(steps => tellTasks(steps),steps);
  const plan = find('#plans .field-row>summary');
  // The own plan of the agent shows until the chat has steps in Circus.
  await page.evaluate(() => window.tell('shop',{sessionUpdate:'plan_update',plan:{type:'items',planId:'main',entries:[{content:'Plan of the agent',status:'in_progress'}]}}));
  await plan.filter({hasText:'Plan of the agent'}).waitFor();
  await tell([{number:1,text:'Step in Circus',state:'now'}]);
  await plan.filter({hasText:'Step in Circus'}).waitFor();
  assert.equal(await plan.count(),1);
  // Finished steps leave when new work begins.
  await tell([{number:1,text:'Step in Circus',state:'done'}]);
  await plan.filter({hasText:'To-do finished'}).waitFor();
  await page.evaluate(() => window.tell('shop',{sessionUpdate:'state_update',state:'running'}));
  await plan.filter({hasText:'Plan of the agent'}).waitFor();
  await page.evaluate(() => window.tell('shop',{sessionUpdate:'state_update',state:'idle'}));
  await tell([{number:2,text:'The next step',state:'next'}]);
  await plan.filter({hasText:'The next step'}).waitFor();
  await tell([]);
  await plan.filter({hasText:'Plan of the agent'}).waitFor();
  await page.evaluate(() => tellTasks([],404));
  await page.keyboard.press('Control+j');
  await find('#docNew').getByText('Tasks',{exact:true}).click();
  await tab.getByText('has no tasks yet. They show here after its update').waitFor();
  await page.evaluate(() => tellTasks([],500));
  await tab.getByText('The tasks did not come: A fault').waitFor();
  await tab.getByRole('button',{name:'Try again'}).waitFor();
  await page.evaluate(() => tellTasks([]));
  await tab.getByText('This chat has no task').waitFor();

  // A chat that starts in a project knows it, although its page is there before the list of the chats.
  const tree = page.locator('#projects').first();
  await tree.getByTitle('New project',{exact:true}).click();
  await tree.locator('#new-name').fill('Garden');
  await page.keyboard.press('Enter');
  await tree.getByTitle('New chat in Garden',{exact:true}).click();
  await openChat(page,{title:'Plants',session:'plants',folder:'/home/ada/shop'});
  await tree.locator('.row.topic.current',{hasText:'Plants'}).waitFor();
  await find('#chat .reply').first().waitFor();
  await find('#actToggle').click();
  await find('#docNew').getByText('Tasks',{exact:true}).click();
  await tab.getByRole('radio',{name:'All tasks'}).click();
  await tab.getByText('Garden has no tasks yet').waitFor();

  // An agent that does not start leaves the task free. The next try takes it before the first message.
  const task = {number:'TASK-1',title:'Water the roses',status:'next',priority:'medium',project:null,project_id:null,shared_in:null,chat:null,changed:'2026-01-01T00:00:00Z',steps:[0,0]};
  await tree.getByTitle('New chat',{exact:true}).click();
  await openChat(page,{title:'Loose',session:'loose',folder:'/home/ada/shop'});
  await find('#chat .reply').first().waitFor();
  await page.evaluate(task => {
    window.silent = {'session/new':'The agent is broken'};
    tellTasks([],200,[task]);
  },task);
  await find('#actToggle').click();
  await find('#docNew').getByText('Tasks',{exact:true}).click();
  await tab.getByRole('radio',{name:'All tasks'}).click();
  await tab.locator('[data-key="row-TASK-1"]').click({button:'right'});
  await app.getByRole('menuitem',{name:'Start work'}).click();
  await find('#retryLaunch').waitFor();
  await find('#chat').getByText('The agent is broken').waitFor();
  assert.deepEqual(await page.evaluate(() => [window.taken ?? [],window.prompts]),[[],[]]);
  await page.evaluate(() => Object.assign(window,{silent:{},takeFails:'“Roses” works on TASK-1'}));
  await find('#retryLaunch').click();
  await find('#chat').getByText('“Roses” works on TASK-1').waitFor();
  assert.deepEqual(await page.evaluate(() => [window.taken,window.prompts]),[[{terminal:'t-empty',number:'TASK-1'}],[]]);
  await page.evaluate(() => {window.takeFails = ''});
  await find('#retryLaunch').click();
  await page.waitForFunction(() => window.prompts.length === 1);
  assert.match((await page.evaluate(() => window.prompts))[0],/^Work on the task TASK-1: Water the roses\n\n.*hc tasks take TASK-1/);
  await tree.locator('.row.topic.current',{hasText:'TASK-1: Water the roses'}).waitFor();
  await tree.locator('.row.topic',{hasText:'Plants'}).locator('.primary').click();

  // The first page of the window reads the tasks for all. When it is gone, the others still follow the changes.
  await page.evaluate(() => document.querySelector('iframe').remove());
  await tell([{number:3,text:'Water the plants',state:'now'}]);
  await plan.filter({hasText:'Water the plants'}).waitFor();
}

// Settings → Linear: the interval, the last round, what waits, a fault, and the way to send at once.
async function checkCopy(page) {
  const app = appOf(page),box = app.locator('.settings-linear'),facts = box.locator('dl'),send = box.locator('[data-do=send]');
  const change = facts => page.evaluate(facts => {
    const {sampleTasks} = window.runner;
    if (facts) Object.assign(sampleTasks.copies[0],facts);
    else sampleTasks.copies = [];
    sampleTasks.changed();
  },facts);
  await app.locator('#projects .row').filter({has:page.locator('.name').getByText('Backend',{exact:true})}).first().locator('.primary').click();
  await app.locator('#paneTitle').filter({hasText:'Backend'}).waitFor();
  await page.keyboard.press('Control+,');
  const row = app.locator('#sections button').filter({hasText:/^\s*Linear\s*$/});
  await row.click();
  await facts.getByText('3 tasks wait').waitFor();
  await shot(page,'copy');

  await box.locator('[data-do=pick]').click();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await box.locator('.settings-value>span').first().filter({hasText:'Every hour'}).waitFor();
  assert.equal(await page.evaluate(() => window.runner.sampleTasks.copies[0].rounds.minutes),60);

  const rounds = {minutes:60,ended:'2026-12-30T08:06:00Z',fault:'Linear: Rate limit exceeded'};
  await change({rounds,waits:1,refused:['DEV-12: somebody changed the status there. The copy left it as it is']});
  await box.getByText('Linear takes no more requests for now.').waitFor();
  await facts.getByText('1 task waits').waitFor();
  await box.locator('.refused li').filter({hasText:'DEV-12'}).waitFor();
  await shot(page,'copy-fault');
  await page.setViewportSize({width:420,height:900});
  assert.equal(await box.evaluate(element => element.scrollWidth > element.clientWidth + 1),false,'nothing is wider than the page');
  await shot(page,'copy-narrow');
  await page.setViewportSize({width:1500,height:1000});

  // It says what it does, and the focus stays on the button.
  await send.focus();
  await page.keyboard.press('Enter');
  await send.filter({hasText:'Sending…'}).waitFor();
  assert.equal(await send.isDisabled(),true);
  await facts.getByText('Nothing waits').waitFor();
  await send.filter({hasText:'Send now'}).waitFor();
  assert.equal(await box.locator('.settings-error').count(),0);
  assert.equal(await send.evaluate(button => button === document.activeElement),true);

  await page.evaluate(() => {window.runner.sampleTasks.status = 503});
  await send.click();
  await box.getByText('The changes were not sent: The sample has a fault').waitFor();
  assert.equal(await send.isEnabled(),true);
  await page.evaluate(() => {window.runner.sampleTasks.status = 200});
  await send.click();
  await box.locator('.settings-error').waitFor({state:'detached'});

  // Without a project in Linear the page is not there.
  await change();
  await row.waitFor({state:'detached'});
  await box.waitFor({state:'detached'});
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    for (const [check,address] of [[checkPrototype,PROTOTYPE],[checkRow,PROTOTYPE],[checkStart,PROTOTYPE],[checkPlaces,PROTOTYPE],[checkBeside,PROTOTYPE],[checkCopy,PROTOTYPE],[checkApp]]) {
      const page = await browser.newPage({viewport:{width:1500,height:1000},reducedMotion:'reduce'});
      page.setDefaultTimeout(10000);
      // A page that checkApp removed can end a drawing, and its icons do not move any more.
      page.on('pageerror',error => /setting 'currentTime'/.test(error.message) || errors.push(error.stack ?? error.message));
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
