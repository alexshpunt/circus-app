// Web pages in extensions: an extension of a package shows one with the calls that the browser uses, and a browser
// that fails goes away alone.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {openWithExtensions} = require('./lib/extension-agent.cjs');
const {openView} = require('./lib/panel.cjs');

const VIEWER = `export default function (circus) {
  const tab = circus.addTab({name:'Status',icon:'browser',open});
  let page;
  function open() {
    tab.open();
    if (page) return;
    tab.box.innerHTML = '<div style="height:400px"></div><output></output>';
    page = circus.webPages.connect(tab.box.firstElementChild,{
      script:'"viewer"',
      onState:({title}) => tab.rename(title),
      onMessage:text => {tab.box.querySelector('output').textContent = text}
    });
    page.go('https://status.example/');
  }
}`;
const NOTE = `export default circus => circus.addView('end-of-chat',box => {box.innerHTML = '<p class="other-extension">I work</p>'})`;
const FILES = {viewer:VIEWER,note:NOTE};

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});

  // planted: [text of the browser, its replacement].
  async function start(planted) {
    const page = await browser.newPage({viewport:{width:1600,height:900}});
    page.setDefaultTimeout(8000);
    const app = await openWithExtensions(page,{
      extensions:{viewer:'Viewer',note:'Note'},entries:[],start:{pages:true},readFile:name => FILES[name],
      change(html) {
        if (!planted) return html;
        assert.ok(html.includes(planted[0]),`The browser has no "${planted[0]}"`);
        return html.replace(planted[0],() => planted[1]);
      }
    });
    await app.locator('.other-extension').waitFor();
    const sent = op => page.evaluate(op => messages.filter(message => message.type === 'page' && message.op === op),op);
    const answer = (id,event,data) => page.evaluate(message => fromApp(message),{type:'page',id,event,...data});
    return {page,app,sent,answer,errors:app.locator('.extension-error')};
  }

  // The page of an extension stands in its tab and goes with it.
  {
    const {page,app,sent,answer,errors} = await start();
    await openView(app,'Status');
    const [{id}] = await sent('open');
    assert.equal((await sent('script')).at(-1).source,'"viewer"');
    assert.deepEqual((await sent('go')).map(({id,url}) => [id,url]),[[id,'https://status.example/']]);
    await answer(id,'state',{url:'https://status.example/',title:'All systems',loading:false,back:false,forward:false});
    await app.locator('#paneTabs [aria-selected=true]').filter({hasText:'All systems'}).waitFor();
    await answer(id,'site',{message:'Hello from the page'});
    await app.locator('#docExtension-viewer output').filter({hasText:'Hello from the page'}).waitFor();
    assert.equal(await errors.count(),0);
    await page.keyboard.press('Control+,');
    await app.locator('#sections').getByRole('button',{name:'Extensions'}).click();
    assert.deepEqual(await app.locator('.settings-extensions label').allInnerTexts(),['Annotations','Browser','Guide for agents','Questions and Inbox','Terminals of the agent','Viewer','Note']);
    await app.locator('[data-extension=viewer]').uncheck();
    await app.locator('#docExtension-viewer').waitFor({state:'detached'});
    await page.waitForFunction(id => messages.some(message => message.op === 'close' && message.id === id),id);
    await page.close();
  }

  // The chat and the other extensions work without the browser.
  async function useWithout({page,app,errors},reason) {
    await errors.filter({hasText:'Browser'}).filter({hasText:reason}).waitFor();
    assert.equal(await errors.count(),1);
    assert.equal(await app.locator('.browser').count(),0,'A part of the failed browser stays');
    assert.ok(await app.locator('.other-extension').isVisible(),'The other extension went too');
    await app.locator('#input').fill('Are you there?');
    await app.locator('#input').press('Enter');
    await page.waitForFunction(() => sent.some(({prompt}) => prompt?.some(({text}) => text?.includes('Are you there?'))));
  }
  {
    const broken = await start(['function startBrowser(circus) {',"function startBrowser(circus) {throw new Error('Broken at the start');"]);
    await useWithout(broken,'Broken at the start');
    await openView(broken.app,'Status');
    assert.equal((await broken.sent('open')).length,1,'The other extension has no page');
    await broken.page.close();
  }
  {
    const broken = await start(['onState(data) {',"onState(data) {if (data.title === 'Bad') throw new Error('Broken by a page');"]);
    await openView(broken.app,'Browser');
    const [{id}] = await broken.sent('open');
    await broken.answer(id,'state',{url:'https://bad.example/',title:'Bad',loading:false,back:false,forward:false});
    await useWithout(broken,'Broken by a page');
    assert.deepEqual((await broken.sent('close')).map(message => message.id),[id],'The page of the failed browser runs on');
    if (process.env.SHOTS) await broken.page.screenshot({path:process.env.SHOTS + '/browser-failed.png'});
  }

  await browser.close();
  console.log('An extension shows a web page, and a browser that fails goes away alone.');
})().catch(error => {console.error(error);process.exit(1)});
