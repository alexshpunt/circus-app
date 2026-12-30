// One choice of a folder for a new chat, for a project and for a new project: the last folders, then a dialog with the
// folders of the machine.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {projectRow} = require('./lib/projects.cjs');
const {openNative} = require('./lib/native.cjs');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const context = await browser.newContext({viewport:{width:1280,height:850}});
  const errors = [];
  async function open() {
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror',error => errors.push(error.message));
    return page;
  }
  // SHOTS is a folder for pictures of each step, after the menus and the lists are there.
  const shot = async (page,name) => {
    if (!process.env.SHOTS) return;
    await page.waitForTimeout(300);
    await page.screenshot({path:`${process.env.SHOTS}/${name}.png`});
  };
  // The menu and the dialog are in the page of the chat or in the window around it.
  const partsOf = place => {
    const menu = place.locator('.folder-menu.show'),dialog = place.locator('.folder-dialog[open]');
    return {menu,dialog,rows:() => menu.locator('.name').allInnerTexts(),field:dialog.getByLabel('Folder path'),
      folder:name => dialog.locator('.folder-list button').filter({hasText:new RegExp('^'+name.replaceAll('.','\\.')+'$')}),
      names:() => dialog.locator('.folder-list button').allInnerTexts()};
  };
  try {
    const page = await open(),key = name => page.keyboard.press(name);
    await page.goto(pathToFileURL('prototype.html').href+'#projects');
    const app = appOf(page),tree = app.locator('#projects'),chip = app.locator('button#folder');
    await tree.getByTitle('New chat',{exact:true}).click();
    await app.locator('body.home').waitFor();

    // A new chat: the mouse.
    const chat = partsOf(app);
    await chip.click();
    assert.deepEqual(await chat.rows(),['~/dev/circus','~/dev/shop','~/dev/website','~/dev/notes','Choose Folder…']);
    await shot(page,'chat-menu');
    await chip.click();
    await chat.menu.waitFor({state:'hidden'});
    await chip.click();
    await chat.menu.getByText('~/dev/shop').click();
    assert.equal(await chip.innerText(),'~/dev/shop');
    await chip.click();
    assert.equal((await chat.rows())[0],'~/dev/shop','the last folder is not the first');
    await chat.menu.getByText('Choose Folder…').click();
    await chat.folder('api').waitFor();
    assert.deepEqual(await chat.names(),['..','api','web']);
    assert.equal(await chat.field.inputValue(),'~/dev/shop/');
    await shot(page,'dialog');
    await chat.folder('..').click();
    await chat.folder('notes').waitFor();
    await chat.folder('..').click();
    await chat.folder('pictures').waitFor();
    assert.ok(!(await chat.names()).includes('.config'),'a hidden folder shows');
    await chat.folder('..').click();
    await chat.folder('demo').waitFor();
    assert.equal(await chat.field.inputValue(),'/home/');
    // The keys: the name filters, the arrows go into the list.
    const {height} = await chat.dialog.boundingBox();
    await chat.field.fill('~/.c');
    await chat.folder('.config').waitFor();
    await chat.field.fill('~/dev/ci');
    await chat.folder('circus').waitFor();
    assert.deepEqual(await chat.names(),['..','circus']);
    await key('Enter');
    await chat.dialog.getByText('There is no such folder on laptop · WSL').waitFor();
    assert.equal((await chat.dialog.boundingBox()).height,height,'the error changed the height of the dialog');
    assert.equal(await chat.field.inputValue(),'~/dev/ci','the dialog lost what the user typed');
    await shot(page,'dialog-error');
    await key('ArrowDown');
    await key('ArrowDown');
    await key('Enter');
    await chat.folder('docs').waitFor();
    assert.ok(await chat.field.evaluate(field => field === document.activeElement));
    await key('Enter');
    await chat.dialog.waitFor({state:'hidden'});
    assert.equal(await chip.innerText(),'~/dev/circus');
    // A cancellation changes nothing and gives the focus back.
    await chip.click();
    await key('End');
    await chat.menu.getByText('Choose Folder…').click();
    await chat.field.fill('/work/');
    await key('Escape');
    await chat.dialog.waitFor({state:'hidden'});
    assert.equal(await chip.innerText(),'~/dev/circus');
    assert.ok(await chip.evaluate(button => button === document.activeElement));

    // The default folder of a project, in the window around the chats.
    const project = partsOf(page.locator('.shell'));
    await projectRow(tree,'Marketing').click({button:'right'});
    await page.locator('.sidebar-menu.show').getByText('Set Default Folder').click();
    assert.equal((await project.rows())[0],'Automatic');
    assert.equal(await project.menu.locator('.value.path').innerText(),'/home/demo','Automatic does not tell its folder');
    await shot(page,'project-menu');
    await project.menu.getByText('Choose Folder…').click();
    await project.field.fill('/work/design');
    await shot(page,'project-dialog');
    await key('Enter');
    await project.dialog.waitFor({state:'hidden'});
    await projectRow(tree,'Marketing').hover();
    await page.locator('.shell .tooltip:popover-open').getByText('/work/design',{exact:true}).waitFor();
    await shot(page,'project-tooltip');
    await tree.getByTitle('New chat in Marketing',{exact:true}).click();
    await app.locator('button#folder').filter({hasText:'/work/design'}).waitFor();

    // A new project: the menu and the dialog stand over the window of the project.
    await page.setViewportSize({width:1000,height:640});
    await tree.getByTitle('New project',{exact:true}).click();
    const fresh = partsOf(tree);
    await tree.locator('#new-name').fill('Folders');
    assert.equal(await tree.locator('#folder-path').innerText(),'/home/demo','a new project does not tell its folder');
    await shot(page,'new-project-automatic');
    await tree.locator('#folder').click();
    await shot(page,'new-project-menu');
    const [button,name] = await Promise.all(['#folder','#new-name'].map(selector => tree.locator(selector).boundingBox()));
    assert.ok(Math.abs(button.x + button.width - name.x - name.width) < 1,'the button of the folder ends before the fields');
    await fresh.menu.getByText('Choose Folder…').click();
    await fresh.field.fill('/work/api');
    await key('Enter');
    await fresh.dialog.waitFor({state:'hidden'});
    assert.equal(await tree.locator('#folder-name').innerText(),'/work/api');
    assert.equal(await tree.locator('#folder-path').innerText(),'','the folder of Automatic stayed');
    await shot(page,'new-project');
    await tree.locator('#folder').click();
    await key('Escape');
    assert.ok(await tree.locator('#new-name').isVisible(),'Escape in the menu closed the window of the project');
    await tree.getByRole('button',{name:'Create'}).click();
    await projectRow(tree,'Folders').hover();
    await tree.getByTitle('New chat in Folders',{exact:true}).click();
    await app.locator('button#folder').filter({hasText:'/work/api'}).waitFor();
    await page.setViewportSize({width:420,height:640});
    await chip.click();
    await shot(page,'narrow-menu');
    await key('Escape');

    // Without a folder of its own, a project starts the dialog in the folder of the nearest project around it.
    await page.setViewportSize({width:1000,height:640});
    const path = tree.locator('#folder-path');
    const create = async (parent,name,start,taken) => {
      await projectRow(tree,parent).hover();
      await tree.getByTitle('New project in '+parent,{exact:true}).click();
      await tree.locator('#new-name').fill(name);
      assert.equal(await path.innerText(),taken,'the wrong folder of Automatic in '+parent);
      await tree.locator('#folder').click();
      await fresh.menu.getByText('Choose Folder…').click();
      assert.equal(await fresh.field.inputValue(),start,'the wrong start for a project in '+parent);
      await key('Escape');
      await fresh.dialog.waitFor({state:'hidden'});
      assert.equal(await tree.locator('#folder-name').innerText(),'Automatic','the start became the folder');
      await tree.getByRole('button',{name:'Create'}).click();
      await projectRow(tree,name).waitFor();
    };
    await create('Product launch','No folder above','~/','/home/demo');
    await create('Folders','Nested','/work/api/','/work/api');
    await create('Nested','Deeper','/work/api/','/work/api');
    // The chats of a nested project start in the folder of the outer one, also after the outer one gets another.
    const chatIn = async (name,folder) => {
      await projectRow(tree,name).hover();
      await tree.getByTitle('New chat in '+name,{exact:true}).click();
      await app.locator('body.home button#folder').filter({hasText:folder}).waitFor();
    };
    await chatIn('Nested','/work/api');
    await app.locator('#input').fill('Read the notes');
    await app.locator('#input').press('Enter');
    await app.locator('body:not(.home)').waitFor();
    await projectRow(tree,'Folders').click({button:'right'});
    await page.locator('.sidebar-menu.show').getByText('Set Default Folder').click();
    await project.menu.getByText('/work/design').click();
    await chatIn('Nested','/work/design');
    await chatIn('Deeper','/work/design');

    // A press outside is a cancel. An open menu takes the first one, and a selection that ends outside is no press.
    const press = () => page.mouse.click(5,5),dialog = tree.locator('dialog[open]:has(#new-name)');
    await tree.getByTitle('New project',{exact:true}).click();
    await tree.locator('#new-name').fill('Never created');
    const field = await tree.locator('#new-name').boundingBox();
    await page.mouse.move(field.x + 60,field.y + field.height / 2);
    await page.mouse.down();
    await page.mouse.move(5,5);
    await page.mouse.up();
    assert.ok(await dialog.isVisible(),'a selection of text closed the dialog');
    await tree.locator('#folder').click();
    await press();
    await fresh.menu.waitFor({state:'hidden'});
    assert.ok(await dialog.isVisible(),'the press closed more than the menu');
    await tree.locator('#folder').click();
    await fresh.menu.getByText('Choose Folder…').click();
    await fresh.field.fill('/srv');
    await press();
    await fresh.dialog.waitFor({state:'hidden'});
    assert.ok(await dialog.isVisible(),'the press closed both dialogs');
    assert.equal(await tree.locator('#folder-name').innerText(),'Automatic','a press outside chose the folder');
    await press();
    await dialog.waitFor({state:'hidden'});
    assert.equal(await projectRow(tree,'Never created').count(),0);

    await projectRow(tree,'Deeper').click({button:'right'});
    await page.locator('.sidebar-menu.show').getByText('Set Default Folder').click();
    assert.equal(await project.menu.locator('[aria-checked=true] .name').innerText(),'Automatic');
    await project.menu.getByText('Choose Folder…').click();
    assert.equal(await project.field.inputValue(),'/work/design/');
    await key('Escape');
    await project.dialog.waitFor({state:'hidden'});
    await page.setViewportSize({width:420,height:640});

    // A machine that does not answer.
    await app.locator('#machine').click();
    await app.locator('.pop.show').getByText('vps',{exact:true}).click();
    await chip.click();
    await chat.menu.getByText('Choose Folder…').click();
    await chat.dialog.getByText('This machine does not answer').waitFor();
    await chat.dialog.getByText('Try again').click();
    await chat.dialog.getByText('This machine does not answer').waitFor();
    await shot(page,'narrow-failure');
    await page.close();

    // Real agents: the folders come from the machine, and the last ones outlive the app.
    const native = await open();
    await native.addInitScript(() => {
      if (window === top) localStorage.setItem('circus.recent-folders',JSON.stringify({'laptop-wsl':['/home/user/dev/shop','/srv/work']}));
      window.toHost = ({type,message}) => {
        if (type !== 'agents') return;
        const answer = data => queueMicrotask(() => window.fromApp({type:'agents',message:data}));
        if (message.op === 'join') answer({op:'ready',agents:[{id:'pi',name:'Pi'}],home:'/home/user',settings:{summaries:{}}});
        if (message.op !== 'file') return;
        const {action,path} = message.file;
        // A machine that takes its time.
        if (path === '/slow/') return;
        const known = {'~/dev/shop/':'/home/user/dev/shop','/srv/':'/srv'}[path];
        answer({op:'done',id:message.id,result:action === 'look' && known ? {kind:'folder',path:known,entries:[{name:'src',folder:true},{name:'README.md',folder:false}]} : null});
      };
    });
    await openNative(native,{id:20,agents:true});
    const realApp = appOf(native),real = partsOf(realApp);
    await realApp.locator('body.home').waitFor();
    await realApp.locator('button#folder').click();
    await real.menu.getByText('~/dev/shop').waitFor();
    assert.deepEqual((await real.rows()).slice(-3),['~/dev/shop','/srv/work','Choose Folder…']);
    await real.menu.getByText('~/dev/shop').click();
    await realApp.locator('button#folder').click();
    await real.menu.getByText('Choose Folder…').click();
    await real.folder('src').waitFor();
    assert.deepEqual(await real.names(),['..','src']);
    await real.field.fill('/slow/');
    await real.dialog.getByText('Loading…').waitFor();
    await real.field.fill('~/dev/shop/');
    await real.folder('src').waitFor();
    await native.keyboard.press('Enter');
    await real.dialog.waitFor({state:'hidden'});
    assert.equal(await realApp.locator('button#folder').innerText(),'~/dev/shop');
    await native.close();

    // With the folder dialog of Windows: the app gets the whole path and gives one back.
    const windows = await open();
    await windows.addInitScript(() => {
      window.answers = [{result:'/home/user/dev/new'},{result:null},{result:'/mnt/c/dev'},{error:'No dialog'}];
      window.toHost = ({type,id,message}) => {
        if (type === 'folderDialog') queueMicrotask(() => window.fromApp({type,id,...answers.shift()}));
        if (type === 'agents' && message.op === 'join') queueMicrotask(() => window.fromApp({type:'agents',
          message:{op:'ready',agents:[{id:'pi',name:'Pi'}],home:'/home/user',settings:{summaries:{}}}}));
      };
    });
    await openNative(windows,{id:21,agents:true,folderDialog:true});
    const windowsApp = appOf(windows),system = partsOf(windowsApp),shown = windowsApp.locator('button#folder');
    await windowsApp.locator('body.home').waitFor();
    const starts = () => windows.evaluate(() => messages.filter(({type}) => type === 'folderDialog').map(({start}) => start));
    const chooseInSystem = async asked => {
      await shown.click();
      await system.menu.getByText('Choose Folder…').click();
      await windows.waitForFunction(count => messages.filter(({type}) => type === 'folderDialog').length === count,asked);
    };
    await chooseInSystem(1);
    await shown.filter({hasText:'~/dev/new'}).waitFor();
    await chooseInSystem(2);
    assert.equal(await shown.innerText(),'~/dev/new','a cancellation changed the folder');
    await chooseInSystem(3);
    await shown.filter({hasText:'/mnt/c/dev'}).waitFor();
    assert.equal(await system.dialog.count(),0,'our own dialog opened too');
    await chooseInSystem(4);
    await system.dialog.waitFor();
    assert.deepEqual(await starts(),['/home/user','/home/user/dev/new','/home/user/dev/new','/mnt/c/dev']);

    assert.deepEqual(errors,[]);
    console.log('A chat, a project and a new project choose their folder in the same menu, and this computer has the dialog of Windows.');
  } finally {await browser.close();}
})().catch(error => {console.error(error);process.exit(1)});
