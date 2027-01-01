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
// The page takes comments with one option.
const BOARD = `export default function (circus) {
  const tab = circus.addTab({name:'Board',icon:'branch',open});
  let page;
  function open() {
    tab.open();
    if (page) return;
    const place = document.createElement('div');
    tab.box.replaceChildren(place);
    page = circus.webPages.connect(place,{
      comments:{tab},
      inside:"send => {addEventListener('click',() => send({pressed:'a card'}));return {double:value => 2 * value}}",
      onMessage:({pressed}) => tab.rename(pressed),
      onClose() {page = undefined}
    });
    page.go('https://board.example/');
  }
}`;
const NOTE = `export default circus => circus.addView('end-of-chat',box => {box.innerHTML = '<p class="other-extension">I work</p>'})`;
const FILES = {viewer:VIEWER,board:BOARD,note:NOTE};

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});

  // planted: [text of the browser, its replacement].
  async function start(planted) {
    const page = await browser.newPage({viewport:{width:1600,height:900}});
    page.setDefaultTimeout(8000);
    const app = await openWithExtensions(page,{
      extensions:{viewer:'Viewer',board:'Board',note:'Note'},entries:[],start:{pages:true},readFile:name => FILES[name],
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
    assert.deepEqual(await app.locator('.settings-extensions label').allInnerTexts(),['Annotations','Browser','Clown routines','Emoji and GIFs','Guide for agents','Questions, Inbox and Resources','Settings by agents','Terminals','Voice messages and speech','Web search','Work of a chat','Workflow','Creative Studio','Viewer','Board','Note']);
    await app.locator('[data-extension=viewer]').uncheck();
    await app.locator('#docExtension-viewer').waitFor({state:'detached'});
    await page.waitForFunction(id => messages.some(message => message.op === 'close' && message.id === id),id);
    await page.close();
  }

  // The user comments on the page of an extension, and the comment opens the tab again after it was closed.
  {
    const {page,app,sent,answer,errors} = await start(),tab = app.locator('#docExtension-board'),popup = tab.locator('.review-thread');
    const view = {x:0,y:0,width:600,height:500,full:[600,500]},place = {element:true,css:['#card']},rects = [{x:40,y:60,width:200,height:40}];
    const load = async () => {
      const {id} = (await sent('open')).at(-1),site = message => answer(id,'site',{message});
      await answer(id,'state',{url:'https://board.example/',title:'All cards',loading:false,back:false,forward:false});
      await site({hello:true,view});
      return site;
    };
    await openView(app,'Board');
    let site = await load();
    await tab.locator('.inspect:visible:enabled').waitFor();
    assert.equal(await tab.locator('.inspect:visible').count(),1);
    await site({own:{pressed:'a card'}});
    await app.locator('#paneTabs [aria-selected=true]').filter({hasText:'a card'}).waitFor();
    await site({chosen:{place,quote:'Paint the wall',scope:'This week',rects}});
    await popup.locator('[data-act=comment]').click();
    await popup.locator('textarea').fill('In blue');
    await popup.locator('textarea').press('Enter');
    await popup.waitFor({state:'hidden'});
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/page-comments.png'});

    await app.locator('#paneTabs [aria-selected=true]').focus();
    await page.keyboard.press('Control+w');
    await tab.waitFor({state:'detached'});
    await page.waitForFunction(() => messages.some(({type,op}) => type === 'page' && op === 'close'));
    const draft = app.locator('.annotations');
    await draft.getByRole('button').first().click();
    await draft.locator('.jump-note',{hasText:'In blue'}).click();
    await tab.waitFor();
    site = await load();
    const notes = (await sent('tell')).findLast(({message}) => message.notes?.length)?.message.notes;
    assert.deepEqual(notes?.map(({place}) => place),[place],'The page does not get its comment back');
    await site({places:{[notes[0].id]:rects}});
    await popup.locator('textarea').waitFor();
    assert.equal(await popup.locator('textarea').inputValue(),'In blue');
    await page.keyboard.press('Escape');
    await app.locator('#input').fill('Look');
    await app.locator('#input').press('Enter');
    await page.waitForFunction(() => sent.some(({prompt}) => prompt?.some(({text}) => text?.includes('In blue'))));
    assert.match(await page.evaluate(() => sent.findLast(({prompt}) => prompt).prompt.map(({text}) => text).join('\n')),/Board page · This week\s*\n.*Paint the wall/);

    // What the user typed into a comment stays when the tab closes.
    await site({chosen:{place:{element:true,css:['#door']},quote:'Hang the door',scope:'This week',rects}});
    await popup.locator('[data-act=comment]').click();
    await popup.locator('textarea').fill('On the left');
    await app.locator('#paneTabs [aria-selected=true]').focus();
    await page.keyboard.press('Control+w');
    await tab.waitFor({state:'detached'});
    await openView(app,'Board');
    await load();
    await tab.locator('.review-list button').filter({hasText:'Hang the door'}).waitFor({state:'attached'});

    // A page that closes itself is gone, and the tab opens a new one with the comments.
    const {id:gone} = (await sent('open')).at(-1);
    await answer(gone,'closed');
    await tab.locator('.site-stage').waitFor({state:'detached'});
    assert.equal(await tab.locator('.site-place').count(),0,'The place of the closed page covers the tab');
    assert.equal((await sent('close')).filter(({id}) => id === gone).length,1);
    await openView(app,'Board');
    await load();
    assert.notEqual((await sent('open')).at(-1).id,gone);
    await tab.locator('.review-list button').filter({hasText:'Hang the door'}).waitFor({state:'attached'});

    // Without comments the page has no row of buttons, and the script of the extension still works.
    await page.keyboard.press('Control+,');
    await app.locator('#sections').getByRole('button',{name:'Extensions'}).click();
    await app.locator('[data-extension=annotations]').uncheck();
    await page.keyboard.press('Escape');
    await tab.locator('.review-head:visible').waitFor({state:'detached'});
    await app.locator('#paneTabs [aria-selected=true]').focus();
    await page.keyboard.press('Control+w');
    await tab.waitFor({state:'detached'});
    await openView(app,'Board');
    site = await load();
    await site({own:{pressed:'no comments'}});
    await app.locator('#paneTabs [aria-selected=true]').filter({hasText:'no comments'}).waitFor();
    assert.equal(await tab.locator('.review-head:visible,.inspect').count(),0);
    assert.equal(await errors.count(),0);

    // The script really runs in a page: the marks of the user, the messages of the extension and its functions.
    const real = await browser.newPage();
    await real.setContent('<h2>This week</h2><button id="card">Paint the wall</button>');
    await real.evaluate((await sent('script')).at(-1).source);
    const next = () => real.evaluate(() => circus.next(7).then(JSON.parse));
    assert.ok((await next()).some(({hello}) => hello));
    await real.locator('#card').click();
    assert.ok((await next()).some(({own}) => own?.pressed === 'a card'));
    assert.deepEqual(await real.evaluate(() => [circus.double(7,4),circus.double(6,4)]),[8,'gone']);
    await real.close();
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
