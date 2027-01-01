// The Windows app keeps the projects and drafts of a window through reloads at any moment and through a restart.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative,reloadNative} = require('./lib/native.cjs');
const FIRST_WINDOW = 1;
const PROJECT = 'My own project';

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const context = await browser.newContext({viewport:{width:1280,height:850}});
  const errors = [];
  async function start(options) {
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror',error => errors.push(error.message));
    // Source edits in a row make the app capture the page also while it loads.
    await page.addInitScript(() => {
      if (window !== top) return;
      window.captures = [];
      const timer = setInterval(() => {
        const state = window.captureSession?.();
        if (state) captures.push(state);
        if (captures.length > 40) clearInterval(timer);
      });
    });
    await openNative(page,{id:FIRST_WINDOW,agents:true,...options});
    await page.waitForFunction(() => captures.length > 40 || captureSession());
    return page;
  }
  const projects = page => appOf(page).locator('#projects').getByText(PROJECT,{exact:true});
  const input = page => appOf(page).locator('#input:visible');

  let page = await start();
  await input(page).fill('A draft');
  // A new project, as the dialog adds it.
  await page.evaluate(name => {
    const state = captureSession(),{root} = state.projects;
    root.children.push({type:'group',id:'n90',name,path:'',expanded:true,children:[]});
    window.captureSession = () => state;
  },PROJECT);
  await reloadNative(page);
  await projects(page).waitFor();
  assert.equal(await input(page).inputValue(),'A draft');

  await page.waitForFunction(() => captures.length > 40);
  const lost = await page.evaluate(name => captures.filter(({projects,draft}) =>
    !projects?.root.children.some(item => item.name === name) || draft.text !== 'A draft').length,PROJECT);
  assert.equal(lost,0,'A capture during the load keeps the projects and the draft');

  assert.deepEqual(await page.evaluate(() => restartLosses()),[],'An update can restart the app with a text draft');

  // Files in a draft cannot be stored, but they do not stop the rest.
  const file = 'invoice.pdf';
  await appOf(page).locator('#file').setInputFiles({name:file,mimeType:'application/pdf',buffer:Buffer.from('test')});
  const {deferred,losses,chat} = await page.evaluate(() => {
    localStorage.removeItem('circus.window');
    return {deferred:captureSession().deferred,losses:restartLosses(),chat:document.querySelector('iframe').topic.name};
  });
  assert.equal(losses.length,1);
  assert.ok(chat && losses[0].includes(chat),JSON.stringify({chat,losses}));
  assert.ok(losses[0].includes(file),losses[0]);
  assert.ok(deferred,'The app waits with a reload and an update while a draft has files');
  await page.close();
  page = await start();
  await projects(page).waitFor();
  assert.equal(await input(page).inputValue(),'');
  assert.deepEqual(errors,[]);

  // An app that already ran before the samples left the page has another number for its first window.
  // The captures from the start store the number of this page, so they must end first.
  await page.waitForFunction(() => captures.length > 40);
  await page.evaluate(() => localStorage.setItem('circus.window',JSON.stringify({...JSON.parse(localStorage.getItem('circus.window')),id:14})));
  await page.close();
  page = await start({id:14});
  await projects(page).waitFor();
  assert.deepEqual(await page.evaluate(() => restartLosses()),[],'The window with the old number is not stored');
  await input(page).fill('A draft of the old number');
  await page.evaluate(() => {
    const {id:_,...state} = captureSession();
    localStorage.setItem('circus.window',JSON.stringify({...state,id:14}));
  });
  await page.close();
  page = await start();
  await projects(page).waitFor();
  assert.equal(await input(page).inputValue(),'A draft of the old number','The restart with the new number lost the draft');

  // A source edit can break the projects. Such a page must not replace the stored ones.
  await page.close();
  await context.addInitScript(() => {
    if (window === top || sessionStorage.getItem('works')) return;
    let demo;
    Object.defineProperty(window,'demo',{get:() => demo,set(value) {
      demo = Object.assign(value,{createProjects() {throw new Error('Broken projects')}});
    }});
  });
  page = await context.newPage();
  page.on('pageerror',error => errors.push(error.message));
  await openNative(page,{id:FIRST_WINDOW,agents:true});
  await input(page).waitFor();
  assert.equal(await page.evaluate(() => restartLosses()),null,'A window that did not load cannot report losses');
  await page.evaluate(() => captureSession());
  assert.deepEqual(errors.splice(0),['Broken projects']);
  await page.evaluate(() => sessionStorage.setItem('works','yes'));
  await reloadNative(page);
  await projects(page).waitFor();

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('A window keeps its projects and drafts through reloads during its load and through a restart.');
})().catch(error => {console.error(error);process.exit(1)});
