// The package of an extension with a page: its window script, folders in the sidebar, tabs that split, a row that goes to the
// side panel, a page that keeps the chat, and its rows in the menus.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {openWithExtensions} = require('./lib/extension-agent.cjs');

const ICON = '<svg class="color-icon" viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" fill="#c50"/></svg>';
const FILES = {
  'window.js':`export default function ({addButton,openPage,toChats,chats}) {
    addButton({name:'Desk',icon:'${ICON}',press:() => openPage()});
    const start = () => chats.startIn();
    chats.addMenuRow(chat => ({name:'Work at the desk',icon:'${ICON}',run:() => toChats({start,work:chat})}));
    chats.addMenuRow(() => ({name:'New chat at the desk',icon:'${ICON}',async run() {
      const work = chats.startIn();
      await chats.open(work);
      toChats({start,work});
    }}));
    toChats({start});
  }`,
  'index.js':`export default function (circus) {
    const views = new Map(),names = {one:'One.txt',two:'Two.txt',deep:'Deep.txt'};
    function viewOf(id) {
      if (!views.has(id)) views.set(id,Object.assign(document.createElement('p'),{className:'desk-view',textContent:'View of ' + id}));
      return views.get(id);
    }
    const describe = id => ({icon:'${ICON}',name:names[id]});
    const tabs = circus.addTabs({name:'Desk',icon:'${ICON}'});
    function toPanel(id) {
      panes.take(id);
      const tab = tabs.create({label:names[id]});
      tab.box.append(viewOf(id));
      tab.open();
    }
    const side = tabs.landing(toPanel);
    let isWork = false;
    const page = circus.addPage({title:'Desk',besidePanel:true,choose:id => id && (isWork ? toPanel(id) : panes.show(id)),
      opened() {if (isWork) circus.stretchPanel(true)},
      closed(returns) {
        circus.stretchPanel(false);
        if (returns) return;
        isWork = false;
        page.keepChat(false);
      },
      landing:{describe,clearHint:() => panes.landing.clearHint(),join:(id, target) => panes.landing.join(id,target),hint:(...place) => panes.landing.hint(...place)},
      rows:() => ({searches:'Filter files…',empty:'Nothing here',groups:[{name:'Shelf',look:{icon:'Folder'},rows:[
        {id:'one',name:names.one},{id:'two',name:names.two,chosen:panes?.active() === 'two'},
        {id:'shelf/box',name:'Box',look:{icon:'Folder'},closed:true,rows:[{id:'deep',name:names.deep}]}
      ]}]})});
    const panes = circus.kit.panes({box:page.view,viewOf,describe,changed:() => page.update(),
      outside:{hint:side.hint,clearHint:side.clearHint,join:side.join}});
    function work() {
      isWork = true;
      page.keepChat(true);
      page.open();
      toPanel('one');
    }
    let start;
    circus.addMenuRows(() => [{name:'Begin another chat',run:() => start()},isWork ? {name:'Leave the desk',run:page.close} : {name:'Work at the desk',run:work}]);
    circus.fromWindow(value => {start = value.start;if (value.work && value.work === circus.chat.id) work()});
  }`
};

let failed = () => {};
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1500,height:850}});
  page.setDefaultTimeout(8000);
  const app = await openWithExtensions(page,{extensions:{desk:{title:'Desk',window:true}},entries:[],readFile:(name, path) => FILES[path]});
  const rows = page.locator('#sections'),row = name => rows.getByRole('button',{name});
  const middle = async locator => {
    const {x,y,width,height} = await locator.boundingBox();
    return [x + width / 2,y + height / 2];
  };
  const shot = name => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/extension-page-${name}.png`});

  failed = () => shot('failed');

  // The script of the package adds the button, and the page shows a folder in a folder.
  await page.getByRole('button',{name:'Desk'}).click();
  await row('One.txt').waitFor();
  assert.equal(await row('Deep.txt').isVisible(),false,'a closed folder shows its files');
  await row('Box').click();
  await row('Deep.txt').click();
  await app.getByText('View of deep').waitFor();
  await row('Two.txt').click();
  assert.equal(await app.getByText('View of deep').isVisible(),false,'two views of one pane are in sight');
  assert.deepEqual(await app.locator('.window-page .tab bdi').allInnerTexts(),['Deep.txt','Two.txt']);

  // The filter opens the folders.
  await row('Box').click();
  const field = page.getByPlaceholder('Filter files…');
  await field.fill('deep');
  await row('Deep.txt').waitFor();
  assert.equal(await row('One.txt').count(),0);
  await field.fill('');

  // A row goes to the right half of the page.
  const view = await app.locator('.tab-panes:visible').boundingBox();
  await page.mouse.move(...await middle(row('One.txt')));
  await page.mouse.down();
  await page.mouse.move(view.x + view.width - 40,view.y + view.height / 2,{steps:8});
  await shot('drag');
  await page.mouse.up();
  await app.getByText('View of one').waitFor();
  assert.ok(await app.getByText('View of two').isVisible(),'the page is not split');
  const [left,right] = await Promise.all(['two','one'].map(name => app.getByText('View of ' + name).boundingBox()));
  assert.ok(right.x >= left.x + left.width,'the views lie over each other');
  await shot('split');

  // The page that keeps the chat: only its rows are in the sidebar, and the panel gets the room.
  await page.keyboard.press('Escape');
  await rows.waitFor({state:'hidden'});
  await app.locator('#chatOptions').click();
  // The buttons of the extension and the export stand above the settings, and Tab leads to them first.
  const card = app.locator('.chat-options');
  assert.deepEqual(await card.locator('.card-actions button').allInnerTexts(),['Begin another chat','Work at the desk','Export…']);
  assert.ok(await card.locator('.card-actions button').last().evaluate(node => node.getBoundingClientRect().bottom < node.closest('.chat-options').querySelector('h2').getBoundingClientRect().top));
  await page.keyboard.press('Tab');
  assert.equal(await card.locator('.card-actions button').first().evaluate(node => node === node.getRootNode().activeElement),true);
  await shot('card');
  await app.getByText('Work at the desk').click();
  await card.waitFor({state:'hidden'});
  await row('One.txt').waitFor();
  await app.locator('#documents').getByText('View of one').waitFor();
  assert.ok(await app.locator('#input').isVisible(),'the page covers the chat');
  const chat = await app.locator('#chat').boundingBox();
  assert.ok(Math.abs(chat.width - 420) < 3,`the chat is ${chat.width} px wide`);
  await shot('work');
  // Esc in the search field leads to the chat, and the page stays.
  await page.getByPlaceholder('Filter files…').press('Escape');
  assert.ok(await row('One.txt').isVisible(),'Esc ended the page');
  await app.locator('#chatOptions').click();
  await app.getByText('Leave the desk').click();
  await rows.waitFor({state:'hidden'});
  // Narrow text and its insets need 586px.
  assert.ok((await app.locator('#chat').boundingBox()).width >= 586,'the panel did not get its width back');

  // The menu of a chat in the sidebar opens it too.
  await page.locator('.row.topic, .row[data-id]').filter({hasText:'One'}).first().click({button:'right'});
  await page.getByRole('menuitem',{name:'Work at the desk'}).click();
  await row('One.txt').waitFor();

  // The page goes with its chat, and comes back with it.
  await app.locator('#chatOptions').click();
  await app.getByText('Begin another chat').click();
  await row('One.txt').waitFor({state:'hidden'});
  await page.locator('.row.topic, .row[data-id]').filter({hasText:'One'}).first().click();
  await row('One.txt').waitFor();
  assert.ok(Math.abs((await app.locator('#chat').boundingBox()).width - 420) < 3,'the panel is narrow after the way back');
  await shot('back');

  // A new chat can begin on the page.
  await app.locator('#chatOptions').click();
  await app.getByText('Leave the desk').click();
  await row('One.txt').waitFor({state:'hidden'});
  await page.locator('.row.topic, .row[data-id]').filter({hasText:'One'}).first().click({button:'right'});
  await page.getByRole('menuitem',{name:'New chat at the desk'}).click();
  await row('One.txt').waitFor();
  await app.getByText('What are we working on?').waitFor();
  await shot('new');
  // The window is wide and the chat is not: the buttons under the field do not cover each other.
  const chips = await app.locator('#main .options .chip:visible').evaluateAll(all => all.map(one => {
    const {left,right,top,bottom} = one.getBoundingClientRect();
    return {id:one.id,left,right,top,bottom};
  }));
  const covers = (one,other) => one !== other && one.left < other.right - 1 && other.left < one.right - 1 && one.top < other.bottom - 1 && other.top < one.bottom - 1;
  assert.deepEqual(chips.filter(one => chips.some(other => covers(one,other))).map(({id}) => id),[],'buttons under the field cover each other');
  const [session,agent] = ['openSession','agent'].map(id => chips.find(chip => chip.id === id));
  assert.ok(agent.top >= session.bottom,'the folder shares its line with the agent');
  await browser.close();
  console.log('PASS page of an extension');
})().catch(async error => {
  console.error(error);
  await failed();
  process.exit(1);
});
