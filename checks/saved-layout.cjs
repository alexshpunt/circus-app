// The layout of each chat, the groups of chats and the windows are there again after the app was closed.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openView,openFile} = require('./lib/panel.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');

const SITE = 'https://example.com/';
// The window stores a change of the layout after one second.
const STORED_MS = 1500;

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const context = await browser.newContext({viewport:{width:1600,height:900},reducedMotion:'reduce'}),errors = [];
  const disks = {'':createDisk('/work',{'notes.md':'# Notes','pay.js':'pay();'})};

  async function start(fields) {
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror',error => errors.push(error.stack));
    await openWithDisks(page,{disks,reply:'Here',start:{id:1,kept:[1],...fields}});
    const app = appOf(page),at = selector => app.locator(selector);
    const tab = name => at('.pane-tab').filter({hasText:name});
    // The rows of tabs from left to right and from top to bottom. The shown tab has a star, the one in use has two.
    const rows = () => at('#paneTabs:visible,.pane-tabs:visible').evaluateAll(all => all.map(row => {
      const {x,y} = row.getBoundingClientRect();
      return {x,y,text:[...row.children].map(each => each.innerText.trim() + (each.querySelector('[aria-selected=true]') ? each.matches('.current') ? '**' : '*' : '')).join(' ')};
    }).sort((a,b) => Math.abs(a.y - b.y) > 9 ? a.y - b.y : a.x - b.x).map(({text}) => text));
    async function until(read,wanted) {
      let seen;
      for (let tries = 0; tries < 80; tries++) {
        seen = await read();
        if (JSON.stringify(seen) === JSON.stringify(wanted)) return;
        await page.waitForTimeout(50);
      }
      assert.deepEqual(seen,wanted);
    }
    async function drag(from,x,y) {
      const box = await from.boundingBox();
      await page.mouse.move(box.x + 14,box.y + box.height / 2);
      await page.mouse.down();
      // The drag begins before the pointer is over a chat.
      await page.mouse.move(box.x + 22,box.y + box.height / 2 + 4);
      await page.mouse.move(x - 10,y - 10,{steps:4});
      await page.mouse.move(x,y,{steps:3});
      await page.mouse.up();
    }
    return {
      page,app,at,tab,rows,until,drag,
      width:async () => Math.round((await at('.panel-tiles').boundingBox()).width),
      row:name => page.locator('#projects .row.topic').filter({has:page.getByText(name,{exact:true})}),
      chats:() => page.locator('.chat-strip:visible').evaluateAll(all => all.map(strip => [...strip.querySelectorAll('bdi')].map(name => name.textContent))),
      sent:op => page.evaluate(op => messages.filter(message => message.type === 'page' && message.op === op),op),
      async close() {
        await page.waitForTimeout(STORED_MS);
        await page.close();
      },
      /** Leaves the layout as an older version stored it, and gives the text from before. The page also stores its window by a timer, so it must not write any more. */
      async closeAsOlder(name,olderName) {
        await page.waitForTimeout(STORED_MS);
        const text = await page.evaluate(([name,olderName]) => {
          const text = localStorage.getItem('circus.window');
          localStorage.setItem('circus.window',text.replaceAll(name,olderName));
          Storage.prototype.setItem = () => {};
          return text;
        },[name,olderName]);
        await page.close();
        return text;
      }
    };
  }
  async function open(window,name) {
    await openChat(window.page,{title:name,session:name,folder:'/work'});
    await window.until(window.chats,[[name]]);
    await window.at('#chat').getByText('Here').first().waitFor();
  }

  // Two chats get different layouts.
  let window = await start();
  await open(window,'One');
  await openView(window.app,'Files');
  await openFile(window.app,'notes.md');
  // The next page of this check would not know a terminal that starts here.
  await window.page.evaluate(() => {window.startFails = 'The core does not run'});
  await openView(window.app,'Terminals');
  await openView(window.app,'Browser');
  await window.page.keyboard.type(SITE);
  await window.page.keyboard.press('Enter');
  const [{id}] = await window.sent('go');
  await window.page.evaluate(message => fromApp(message),{type:'page',id,event:'state',url:SITE,title:'Example Domain',loading:false,back:false,forward:false});
  await window.tab('Example Domain').waitFor();
  const area = await window.at('.panel-tiles').boundingBox();
  await window.drag(window.tab('Example Domain'),area.x + area.width / 2,area.y + area.height * .9);
  const edge = await window.at('#divider').boundingBox();
  await window.page.mouse.move(edge.x + edge.width / 2,300);
  await window.page.mouse.down();
  await window.page.mouse.move(edge.x - 120,300,{steps:5});
  await window.page.mouse.up();
  await window.tab('Files').getByRole('tab').click();
  const layout = ['Files** Terminals','Example Domain*'],width = await window.width();
  await window.until(window.rows,layout);

  await open(window,'Two');
  await openView(window.app,'Resources');
  await openView(window.app,'Browser');
  await window.page.keyboard.type(SITE + 'two');
  await window.page.keyboard.press('Enter');
  await window.tab('Resources').getByRole('tab').click();
  const second = await window.rows();
  assert.match(second.join(),/^Resources\*\* example\.com/);
  await window.close();

  // Each chat has its own one again.
  window = await start();
  await window.until(window.chats,[['Two']]);
  await window.until(window.rows,second);
  assert.deepEqual(await window.sent('open'),[],'A page behind another tab waits for the user');
  await window.at('.pane-tab').nth(1).getByRole('tab').click();
  await window.until(async () => (await window.sent('go')).map(({url}) => url),[SITE + 'two']);
  await window.row('One').locator('.primary').click();
  await window.until(window.rows,layout);
  assert.equal(await window.width(),width);
  await window.at('#docFiles').getByRole('heading',{name:'Notes'}).waitFor();
  await window.until(async () => (await window.sent('go')).map(({url}) => url),[SITE + 'two',SITE]);
  assert.ok(await window.at('#input').isVisible());

  // A layout from the time before the automatic width has its width in another field. The panel starts with the automatic one.
  assert.match(await window.closeAsOlder('userWidth','width'),/userWidth/,'the layout has the width of the user');
  window = await start();
  await window.until(window.rows,layout);
  const automatic = await window.width();
  assert.notEqual(automatic,width);
  await window.at('#divider').dblclick();
  assert.equal(await window.width(),automatic);

  // A closed panel stays closed and keeps its tabs. A closed tab does not come back.
  await window.tab('Terminals').hover();
  await window.tab('Terminals').locator('.dismiss').click();
  await window.at('#closePane').click();
  await window.until(window.rows,[]);
  // Both chats stand next to each other.
  const panes = await window.page.locator('.panes').boundingBox();
  await window.drag(window.row('Two').locator('.name'),panes.x + panes.width * .95,panes.y + panes.height / 2);
  await window.until(window.chats,[['One'],['Two']]);
  await window.close();

  window = await start();
  await window.until(window.chats,[['One'],['Two']]);
  const chat = window.page.frameLocator('iframe:visible >> nth=0');
  await chat.locator('#chat').getByText('Here').first().waitFor();
  assert.equal(await chat.locator('#panelHeader').isVisible(),false);
  await window.close();

  // A second window has a layout of its own, as long as the app brings it back.
  const stored = () => window.page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('circus.window')).sort());
  window = await start({id:2,kept:[1,2]});
  await open(window,'Three');
  await openView(window.app,'Files');
  await window.close();
  window = await start({id:1,kept:[1,2]});
  await window.until(window.chats,[['One'],['Two']]);
  await window.close();
  window = await start({id:2,kept:[1,2]});
  await window.until(window.chats,[['Three']]);
  await window.until(window.rows,['Files**']);
  assert.deepEqual(await stored(),['circus.window','circus.window.2']);
  assert.deepEqual(await window.page.evaluate(() => restartLosses()),[],'The second window comes back');
  await window.page.close();
  window = await start();
  assert.deepEqual(await stored(),['circus.window'],'The window that the user closed is forgotten');

  // A terminal in a tab of its own waits there until the agent tells about it. The tab Terminals keeps its choice.
  const startTerminals = () => window.page.evaluate(() => {
    for (const name of ['server','tests','docs']) {
      print(name,name + ' runs\r\n');
      tell('Four',{sessionUpdate:'terminal_update',terminalId:name,command:name,capabilities:{cancel:{}},_meta:{'app.circus/background':
        {name,machine:null,program:name,toolCallId:'call-' + name,startedAt:new Date().toISOString(),endedAt:null}}});
    }
    tell('Four',{sessionUpdate:'state_update',state:'idle',background:['server','tests','docs'].map(terminalId => ({type:'terminal',terminalId}))});
  });
  await open(window,'Four');
  await startTerminals();
  await openView(window.app,'Terminals');
  await window.at('.term-names').getByRole('tab',{name:'server'}).click();
  await window.at('#docExtension-terminals').getByRole('button',{name:'Open in a tab of its own'}).click();
  await window.tab('server').waitFor();
  await window.tab('Terminals').getByRole('tab').click();
  await window.at('.term-names').getByRole('tab',{name:'docs'}).click();
  await window.tab('server').getByRole('tab').click();
  await window.until(window.rows,['Terminals 2 server**']);
  await window.close();
  window = await start();
  await window.tab('server').waitFor();
  await window.at('.term-empty:visible').getByText('This terminal is not in the list').waitFor();
  await startTerminals();
  await window.until(window.rows,['Terminals 2 server**']);
  await window.at('.term-empty:visible').waitFor({state:'hidden'});
  await window.at('.term-tab:visible .term-screen').first().waitFor();
  await window.tab('Terminals').getByRole('tab').click();
  await window.at('.term-names').getByRole('tab',{name:'docs',selected:true}).waitFor();

  // The tab Usage had the name Context before. An old layout opens it under its new name.
  await open(window,'Five');
  await window.page.evaluate(() => tell('Five',{sessionUpdate:'usage_update',used:1000,size:2000}));
  await window.at('#contextChip').click();
  await window.until(window.rows,['Usage**']);
  assert.match(await window.closeAsOlder('Usage','Context'),/docUsage/,'the layout has the tab');
  window = await start();
  await window.until(window.rows,['Usage**']);
  await window.at('#usageContext').getByRole('heading',{name:'Context'}).waitFor();

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('Each chat has its tabs, panes and pages again after a start, and so have the groups and the windows.');
})().catch(error => {console.error(error);process.exit(1)});
