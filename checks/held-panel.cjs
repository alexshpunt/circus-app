// The tab Tasks goes along when the user goes from task to task with the buttons of the chats, and the own panel of each chat stays as it was.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openView} = require('./lib/panel.cjs');
const {chooseIn} = require('./lib/projects.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');

// The window stores a change of the layout after one second.
const STORED_MS = 1500,NAMES = ['One','Two','Three'];
const task = (number, title, facts) => ({id:number,number,title,status:'working',priority:'medium',chat:null,changed:new Date().toISOString(),steps:[0,0],waits_for:[],labels:[],project:null,project_id:null,shared_in:null,...facts});
const TASKS = [...NAMES.map((name, at) => task('T-' + (at + 1),'Work of ' + name,{chat:{name,agent:'pi',session:name}})),
  ...Array.from({length:60},(_, at) => task('T-' + (at + 10),'Later work ' + (at + 10),{status:'next'})),task('T-90','Old work',{status:'done'})];
const full = brief => ({...brief,description:'Text',state:'',findings:'',deviations:'',verification:'',version:1,todo:[],blocks:[],blocked_by:[],related:[],log:[],is_yours:false});

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const context = await browser.newContext({viewport:{width:1600,height:900},reducedMotion:'reduce'}),errors = [];
  await context.addInitScript(whole => {window.fullTasks = whole},Object.fromEntries(TASKS.map(one => [one.number,full(one)])));
  const disks = {'':createDisk('/work',{'notes.md':'# Notes','pay.js':'pay();'})};

  async function start(fields) {
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror',error => errors.push(error.stack));
    await openWithDisks(page,{disks,reply:'Here',start:{id:1,kept:[1],...fields}});
    await page.evaluate(tasks => tellTasks([],200,tasks),TASKS);
    const app = appOf(page),at = selector => app.locator(selector),tasks = at('.tasks-view');
    async function until(read, wanted, words) {
      let seen;
      for (let tries = 0; tries < 80; tries++) {
        seen = await read();
        if (JSON.stringify(seen) === JSON.stringify(wanted)) return;
        await page.waitForTimeout(50);
      }
      assert.deepEqual(seen,wanted,words);
    }
    const window = {
      page,app,at,tasks,until,
      // The shown tab has a star. A panel that is closed has none.
      tabs:async () => await at('#panelHeader').isVisible() ? at('.pane-tab:visible').evaluateAll(all => all.map(tab => tab.querySelector('bdi').textContent + (tab.querySelector('[aria-selected=true]') ? '*' : ''))) : [],
      isHeld:() => at('.held-mark:visible').count().then(count => count > 0),
      width:async () => Math.round((await at('.panel-tiles').boundingBox()).width),
      scroll:() => tasks.locator('.tasks-page').evaluate(list => Math.round(list.scrollTop)),
      row:name => page.locator('#projects .row.topic').filter({has:page.getByText(name,{exact:true})}),
      chats:() => page.locator('.chat-strip:visible').evaluateAll(all => all.map(strip => [...strip.querySelectorAll('bdi')].map(name => name.textContent))),
      async choose(name) {
        await window.row(name).locator('.primary').click();
        await until(window.chats,[[name]]);
      },
      async jump(name) {
        await tasks.getByRole('button',{name:'Go to the chat ' + name}).click();
        await until(window.chats,[[name]]);
        await until(() => tasks.locator('.chat-button[aria-current]').evaluateAll(all => all.map(button => button.dataset.key)),['agent-T-' + (NAMES.indexOf(name) + 1)],'the row of the open chat is marked');
      },
      dismiss:name => at('.pane-tab:visible').filter({hasText:name}).locator('.dismiss').click(),
      async close() {
        await page.waitForTimeout(STORED_MS);
        await page.close();
      }
    };
    return window;
  }
  async function open(window, name) {
    await openChat(window.page,{title:name,session:name,folder:'/work'});
    await window.until(window.chats,[[name]]);
    await window.at('#chat').getByText('Here').first().waitFor();
  }

  // One has a closed panel with a tab, Two has two tabs and a width of its own, and Three has none.
  let window = await start();
  await open(window,'One');
  await open(window,'Two');
  await openView(window.app,'Files');
  await openView(window.app,'Resources');
  await window.at('#divider').press('ArrowLeft');
  const own = await window.width();
  await open(window,'Three');
  await openView(window.app,'Files');
  await window.at('#closePane').click();
  await window.choose('One');

  // The list goes along with its words, its groups, its place and its width.
  await openView(window.app,'Tasks');
  await window.tasks.getByRole('radio',{name:'All tasks'}).click();
  await window.tasks.getByLabel('Filter tasks').fill('work');
  await window.tasks.locator('.tasks-filter [role=status]').getByText('64 of 64').waitFor();
  await window.tasks.locator('summary').filter({hasText:'Done'}).press('Enter');
  const isDoneOpen = () => window.tasks.locator('details').filter({hasText:'Done'}).first().evaluate(({open}) => open),done = await isDoneOpen();
  for (let i = 0; i < 5; i++) await window.at('#divider').press('ArrowLeft');
  const width = await window.width();
  await window.tasks.locator('.tasks-page').evaluate(list => {list.scrollTop = 40});
  assert.equal(await window.isHeld(),false,'the own tab has no sign');
  await window.jump('Two');
  await window.until(window.tabs,['Tasks*']);
  assert.ok(await window.isHeld());
  assert.deepEqual([await window.width(),await window.scroll(),await window.tasks.getByLabel('Filter tasks').inputValue(),await isDoneOpen()],[width,40,'work',done]);
  if (process.env.SHOTS) await window.page.screenshot({path:process.env.SHOTS + '/held-panel.png'});
  await window.jump('Three');
  await window.until(window.tabs,['Tasks*']);
  await window.jump('Two');

  // The end is the cross of the tab, or another way to a chat.
  await window.dismiss('Tasks');
  await window.until(window.tabs,['Files','Resources*']);
  assert.deepEqual([await window.width(),await window.isHeld()],[own,false]);
  await window.choose('One');
  await window.until(window.tabs,['Tasks*']);
  assert.equal(await window.isHeld(),false,'the tab of the first chat is its own');
  await window.jump('Three');
  await window.choose('Two');
  await window.until(window.tabs,['Files','Resources*']);
  await window.choose('Three');
  await window.until(window.tabs,[]);

  // A closed panel stays closed, and a held one can close too.
  await window.choose('One');
  await window.jump('Three');
  await window.at('#closePane').click();
  await window.until(window.tabs,[]);
  await window.at('#actToggle').click();
  await window.until(window.tabs,['Tasks*']);
  await window.dismiss('Tasks');
  await window.until(window.tabs,[]);

  // The list comes home to the first chat: an own tab there again, in front of the others and in the state that it has now.
  await window.choose('One');
  await openView(window.app,'Files');
  const home = await window.width();
  await window.at('.pane-tab:visible').filter({hasText:'Tasks'}).getByRole('tab').click();
  await window.jump('Two');
  await window.jump('Three');
  await window.tasks.getByLabel('Filter tasks').fill('Work of');
  await window.tasks.locator('.tasks-filter [role=status]').getByText('3 of 64').waitFor();
  await window.at('#divider').press('ArrowRight');
  await window.jump('One');
  await window.until(window.tabs,['Tasks*','Files']);
  assert.deepEqual([await window.isHeld(),await window.width(),await window.tasks.getByLabel('Filter tasks').inputValue()],[false,home,'Work of']);
  await window.dismiss('Tasks');
  await window.until(window.tabs,['Files*']);
  await window.dismiss('Files');
  await window.until(window.tabs,[]);
  await window.choose('Two');
  await window.until(window.tabs,['Files','Resources*']);

  // On another way the first chat has its list as it was.
  await window.choose('One');
  await openView(window.app,'Tasks');
  await window.tasks.getByRole('radio',{name:'All tasks'}).click();
  await window.tasks.getByLabel('Filter tasks').fill('work');
  await window.jump('Two');
  await window.tasks.getByLabel('Filter tasks').fill('Work of');
  await window.choose('One');
  assert.deepEqual([await window.isHeld(),await window.tasks.getByLabel('Filter tasks').inputValue()],[false,'work']);

  // The held tab is there after a restart, and the own panel behind it too. The other chats are asleep then.
  await window.jump('Two');
  await window.close();
  window = await start();
  await window.until(window.chats,[['Two']]);
  await window.until(window.tabs,['Tasks*']);
  await window.tasks.locator('.tasks-filter [role=status]').getByText('64 of 64').waitFor();
  assert.deepEqual([await window.isHeld(),await window.width()],[true,width]);
  await window.jump('Three');
  await window.until(window.tabs,['Tasks*']);
  await window.choose('Two');
  await window.until(window.tabs,['Files','Resources*']);
  assert.equal(await window.width(),own);

  // What the user opens in the chat stands next to the held tab, and stays in the panel of this chat.
  await window.choose('One');
  await window.jump('Three');
  await openView(window.app,'Resources');
  await window.until(window.tabs,['Tasks','Resources*']);
  await window.dismiss('Tasks');
  await window.until(window.tabs,['Files','Resources*']);
  await window.close();
  window = await start();
  await window.until(window.tabs,['Files','Resources*'],'and after a restart');

  // A draft in the panel of the chat stands at the bottom while the list is there, and goes back after it.
  await window.choose('Two');
  await window.at('#input').fill('Half a message\n'.repeat(12));
  await window.at('#sideDraft').click();
  await window.until(window.tabs,['Files','Resources','Draft*']);
  await window.choose('One');
  await window.jump('Two');
  await window.until(window.tabs,['Tasks*']);
  assert.ok(await window.at('#composer').getByText('Half a message').first().isVisible());
  await window.dismiss('Tasks');
  await window.until(window.tabs,['Files','Resources','Draft*']);
  assert.ok(await window.at('#composer').getByText('Half a message').first().isVisible());
  await window.dismiss('Draft');

  // Another window has its own panels.
  await window.choose('One');
  await window.jump('Two');
  await window.close();
  window = await start({id:2,kept:[1,2]});
  await open(window,'Two');
  await window.until(window.tabs,[]);
  await window.close();

  // In a group the list stays in its chat, because both are on the screen.
  window = await start();
  await window.until(window.tabs,['Tasks*']);
  await window.choose('One');
  const panes = await window.page.locator('.panes').boundingBox(),from = await window.row('Two').locator('.name').boundingBox();
  await window.page.mouse.move(from.x + 14,from.y + from.height / 2);
  await window.page.mouse.down();
  await window.page.mouse.move(from.x + 22,from.y + from.height / 2 + 4);
  await window.page.mouse.move(panes.x + panes.width * .9,panes.y + panes.height / 2,{steps:4});
  await window.page.mouse.move(panes.x + panes.width * .95,panes.y + panes.height / 2,{steps:3});
  await window.page.mouse.up();
  await window.until(window.chats,[['One'],['Two']]);
  await window.page.setViewportSize({width:2400,height:900});
  await window.row('One').locator('.primary').click();
  const frames = [0,1].map(at => window.page.frameLocator(`iframe:visible >> nth=${at}`)),count = selector => Promise.all(frames.map(frame => frame.locator(selector).count()));
  await window.until(async () => (await count('.tasks-view:visible')).toSorted(),[0,1]);
  const list = frames[(await count('.tasks-view:visible')).indexOf(1)].locator('.tasks-view');
  await list.getByRole('button',{name:'Go to the chat Two'}).click();
  await window.until(() => window.page.locator('.chat-tab.current bdi').allTextContents(),['Two']);
  assert.deepEqual([await list.isVisible(),await count('.held-mark:visible')],[true,[0,0]],'the list stays');
  await list.getByRole('button',{name:'Go to the chat Three'}).click();
  await window.until(window.chats,[['Three']]);
  await window.until(window.isHeld,true);

  // The chat with the held tab is gone, and so is the tab.
  await chooseIn(window.row('Three'),'Archive');
  await window.until(() => window.at('.held-mark:visible').count(),0);
  await window.page.close();

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The tab Tasks goes along from chat to chat, and the own panel of each chat stays as it was.');
})().catch(error => {console.error(error);process.exit(1)});
