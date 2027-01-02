// The page can ask Windows to open a form. No check posts to GitHub.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative} = require('./lib/native.cjs');

const project = 'https://github.com/alexshpunt/circus-app/';
const forms = {bug:project+'issues/new',idea:project+'discussions/new?category=ideas',other:project+'discussions/new?category=general'};
const requests = page => page.evaluate(() => messages.filter(message => message.type === 'outside'));
const answer = (page,id,result) => page.evaluate(data => fromApp(data),{type:'outside',id,result});
const errors = [];
async function start(context,extras = {},width = 1160) {
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.on('pageerror',error => errors.push(error.message));
  await page.setViewportSize({width,height:760});
  await openNative(page,{agents:true,pages:true,outside:true,...extras});
  await page.evaluate(() => fromApp({type:'update',version:'1.2.3',commit:'private commit',error:'private log'}));
  return page;
}

// The plain message is one textarea. With attachments, the shell owns the padding and the ring.
async function checkField(input, width) {
  assert.deepEqual(await input.evaluate(el => {
    const field = el.closest('.draft-shell') ?? el,style = getComputedStyle(field);
    return {
      focused:el.matches(':focus'),innerRing:field !== el && getComputedStyle(el).outlineStyle !== 'none',
      ring:style.outlineWidth,padding:[style.paddingTop,style.paddingRight,style.paddingBottom,style.paddingLeft]
    };
  }),{focused:true,innerRing:false,ring:width,padding:Array(4).fill('8px')});
}

async function manual(page) {
  const foot = page.locator('#foot'),dialog = page.locator('.feedback');
  assert.deepEqual(await foot.locator('button').allTextContents(),['Settings','Feedback']);
  const button = value => dialog.locator('[value='+value+']');
  for (const keys of [false,true]) {
    const press = target => keys ? target.press('Enter') : target.click();
    for (const [kind,url] of Object.entries(forms)) {
      const before = (await requests(page)).length;
      await press(foot.locator('#feedback'));
      await press(button(kind));
      assert.match(await dialog.innerText(),/public/);
      assert.doesNotMatch(await dialog.innerText(),/private/);
      assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
      assert.equal(await dialog.locator('textarea').count(),1);
      assert.equal(await dialog.locator('input').count(),0);
      if (!keys) await checkField(dialog.locator('textarea'),'1px');
      await press(button('back'));
      await press(button(kind));
      assert.equal((await requests(page)).length,before);
      const title = 'Title & #1',description = 'Line 1\nLine 2 + ?';
      if (keys) await dialog.locator('textarea').fill(' \n\n'+title+'\n'+description);
      await press(button('open'));
      const sent = await requests(page);
      assert.equal(sent.length,before+1);
      const request = sent.at(-1);
      if (keys) {
        const expected = new URL(url),actual = new URL(request.url);
        expected.searchParams.set('title',title);
        expected.searchParams.set('body',description);
        assert.equal(actual.pathname,expected.pathname);
        assert.equal(actual.origin,expected.origin);
        actual.searchParams.sort();
        expected.searchParams.sort();
        assert.deepEqual([...actual.searchParams],[...expected.searchParams]);
      } else assert.equal(request.url,url);
      assert.ok(await button('open').isDisabled());
      await answer(page,request.id,true);
      await dialog.locator('[value=open]:enabled').waitFor();
      await press(button('cancel'));
      await dialog.waitFor({state:'hidden'});
    }
  }
}

async function attachments(context) {
  const page = await start(context,{feedback:{enabled:true,dumps:false,recording:false}});
  const form = page.locator('.feedback'),get = selector => form.locator(selector);
  const last = op => page.evaluate(op => messages.findLast(m => m.type === 'feedback' && m.op === op),op);
  const reply = async (op,result,error) => page.evaluate(data => fromApp(data),{id:(await last(op)).id,type:'feedback',result,error});
  const state = state => page.evaluate(state => fromApp({type:'feedbackState',state}),state);
  const source = {events:[{time:'10:11',component:'Chat',code:'JS_CHAT',stack:'private'}],
    system:{Windows:'11',Architecture:'X64',RAM:'8192 MB',WebView2:'130.0',Circus:'1.2.3',Computer:'private'}};
  await page.locator('#feedback').click();
  await get('[value=bug]').click();
  await checkField(get('textarea'),'1px');
  if (process.env.SHOTS) await get('.draft-shell').screenshot({path:process.env.SHOTS+'/feedback-focus.png'});
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await checkField(get('textarea'),'1px');
  await get('textarea').click();
  await get('textarea').fill('Search closed');
  await checkField(get('textarea'),'1px');
  assert.ok(await get('[value=open]').isDisabled());
  await get('.attach svg').waitFor();
  await page.waitForFunction(() => messages.some(m => m.op === 'snapshot'));
  await reply('snapshot',source);
  await get('.feedback-selection summary').first().waitFor();
  assert.equal(await get('.feedback-selection input:checked').count(),10);
  await get('.feedback-selection summary').first().press('Enter');
  await get('.feedback-selection summary').last().click();
  assert.doesNotMatch(await form.innerText(),/private/);
  const all = get('.feedback-selection summary input');
  await all.first().press('Space');
  assert.equal(await get('[name=time]').isChecked(),false);
  await all.first().check();
  await get('[name=RAM]').uncheck();
  assert.ok(await all.last().evaluate(input => input.indeterminate));
  await get('.feedback-diagnostics summary').press('Enter');
  const events = await get('.feedback-selection .feedback-preview').innerText();
  assert.equal(events,'10:11 Chat JS_CHAT');
  source.events.push({time:'10:12',component:'App',code:'JS_APP'});
  await page.evaluate(() => dispatchEvent(new ErrorEvent('error',{error:new Error('private')})));
  assert.equal((await last('event')).code,'JS_APP');
  await get('.record').click();
  assert.equal((await last('record')).recording,true);
  await state({enabled:true,recording:true,dumps:false});
  await reply('record');
  await get('.record').filter({hasText:'Stop recording'}).waitFor();
  await get('.folder').click();
  await reply('folder');
  await get('[name=dumps]').check();
  assert.equal((await last('configure')).dumps,true);
  await state({enabled:true,recording:true,dumps:true});
  await reply('configure');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
  const picture = Buffer.concat([png,Buffer.from('private')]);
  await get('textarea').focus();
  await page.evaluate(async data => {
    const blob = new Blob([Uint8Array.from(data)],{type:'image/png'});
    await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
  },[...png]);
  await page.keyboard.press('Control+v');
  await get('.thumbnail img').waitFor();
  await get('textarea').evaluate((input,data) => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(new File([Uint8Array.from(data)],'private.png',{type:'image/png'}));
    input.dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer}));
  },[...picture]);
  await get('.thumbnail img').nth(1).waitFor();
  const preview = await get('.thumbnail img').last().getAttribute('src');
  await get('.open-image').last().press('Enter');
  await page.locator('#imageViewer[open]').waitFor();
  await page.keyboard.press('Escape');
  await get('.open-image').first().click();
  await page.locator('#imageViewer[open] .close-preview').click();
  await page.setViewportSize({width:360,height:760});
  assert.ok(await form.evaluate(el => el.scrollWidth <= el.clientWidth));
  assert.ok(!Buffer.from(preview.split(',')[1],'base64').includes('private'));
  const save = async () => {
    await get('[value=open]').click();
    const saved = await last('save');
    assert.equal(saved.events,events);
    assert.equal(saved.system,'Windows: 11\nArchitecture: X64\nCircus: 1.2.3\nWebView2: 130.0');
    assert.equal(saved.report,'Search closed');
    assert.equal((await requests(page)).length,0);
    return saved;
  };
  assert.deepEqual((await save()).pictures,[preview,preview]);
  await reply('save',{bytes:28000000,name:null});
  await get('.feedback-files [role=alert]').filter({hasText:'25 MB'}).waitFor();
  await get('.remove-image').first().click();
  const data = await save();
  assert.deepEqual(data.pictures,[preview]);
  await reply('save',null,'private error');
  await get('.feedback-files [role=alert]').filter({hasText:'Could not save'}).waitFor();
  await save();
  const zip = process.env.FEEDBACK_WRITER ? await writeReport(data) : {name:'report.zip',bytes:829};
  await reply('save',{name:zip.name,bytes:zip.bytes});
  await get('.zip-file').waitFor();
  assert.match(await form.innerText(),/Anyone with the link/);
  const request = (await requests(page)).at(-1);
  assert.equal(request.url,forms.bug+'?title=Search%20closed');
  await answer(page,request.id,true);
  await get('.show').press('Enter');
  await reply('show');
  await get('.zip-file').hover();
  const box = await get('.zip-file').boundingBox();
  await page.mouse.down();
  await page.mouse.move(box.x+box.width/2+12,box.y+box.height/2);
  await page.mouse.up();
  await reply('drag');
  if (zip.path) await dropReport(context,zip);
  await get('.refresh').click();
  await reply('snapshot',{...source,events:source.events.slice(0,1)});
  await get('.refresh:enabled').waitFor();
  assert.ok(await get('.zip-file').isVisible(), 'The same preview must keep the saved ZIP.');
  await get('.refresh').click();
  await reply('snapshot',source);
  await get('.refresh:enabled').waitFor();
  assert.ok(!await get('.zip-file').isVisible(), 'A changed selection must hide the old ZIP.');
  await all.last().click();
  await all.last().uncheck();
  await get('[value=open]').click();
  assert.equal((await last('save')).system,'');
  assert.equal((await last('save')).events,events+'\n10:12 App JS_APP');
  await reply('save',{name:zip.name,bytes:zip.bytes});
  await get('.zip-file').waitFor();
  await answer(page,(await requests(page)).at(-1).id,true);
  await state({enabled:false,recording:false,dumps:false});
  await get('.zip-file').waitFor({state:'hidden'});
  assert.equal(await get('textarea').inputValue(),'Search closed');
  await get('[value=open]').click();
  const plain = await last('save');
  assert.deepEqual([plain.report,plain.system,plain.events,plain.pictures],['Search closed','','',[preview]]);
  await get('textarea').fill('New description');
  await reply('save',{name:'old.zip',bytes:200});
  await get('[value=open]:enabled').waitFor();
  assert.ok(!await get('.zip-file').isVisible());
  assert.equal((await requests(page)).length,2);
  await get('.remove-image').press('Enter');
  await get('[value=open]').press('Enter');
  assert.equal((await last('save')).id,plain.id);
  const text = (await requests(page)).at(-1);
  assert.equal(text.url,forms.bug+'?title=New%20description');
  await answer(page,text.id,true);
  await state({enabled:true,recording:false,dumps:false});
  await reply('snapshot',source);
  await get('[value=open]').click();
  await page.keyboard.press('Escape');
  await reply('save',{name:'cancelled.zip',bytes:200});
  assert.equal((await requests(page)).length,3);
  await page.close();
}

// With the native writer, give Chromium an actual local ZIP instead of a simulated drop event.
async function writeReport(message) {
  const {mkdtempSync,statSync} = require('node:fs'),path = require('node:path');
  const folder = mkdtempSync(path.join(require('node:os').tmpdir(),'report-'));
  const result = require('node:child_process').execFileSync(process.env.FEEDBACK_WRITER,['--report',folder],{input:JSON.stringify(message)});
  const {bytes,name} = JSON.parse(result),file = path.join(folder,name);
  assert.equal(statSync(file).size,bytes);
  const contents = require('node:child_process').execFileSync('python3',['-c',`
import base64, json, sys, zipfile
with zipfile.ZipFile(sys.argv[1]) as archive:
    print(json.dumps([[name, base64.b64encode(archive.read(name)).decode()] for name in archive.namelist()]))
`,file]);
  const text = value => Buffer.from(value).toString('base64');
  assert.deepEqual(JSON.parse(contents),[
    ['report.txt',text(message.report)],['events.log',text(message.events)],['system.txt',text(message.system)],
    ['picture-1.png',message.pictures[0].split(',')[1]]
  ]);
  return {bytes,name,path:file,folder};
}
async function dropReport(context,zip) {
  const target = await context.newPage();
  try {
    await target.setContent('<form><input type="file" style="width:400px;height:120px"></form>');
    const browser = await context.newCDPSession(target);
    for (const type of ['dragEnter','dragOver','drop']) await browser.send('Input.dispatchDragEvent',{
      type,x:30,y:30,data:{items:[],files:[zip.path],dragOperationsMask:1}
    });
    const file = await target.locator('input').evaluate(async input => {
      const [file] = input.files;
      return [file.name,file.size,await file.slice(0,2).text()];
    });
    assert.deepEqual(file,[zip.name,zip.bytes,'PK']);
    console.log('Chromium received the generated ZIP in a local form.');
  } finally {
    await target.close();
    require('node:fs').rmSync(zip.folder,{recursive:true});
  }
}

async function incidents(page) {
  const dialog = page.locator('dialog[open] .feedback'),open = dialog.locator('[value=open]');
  await page.evaluate(() => {
    dispatchEvent(new Event('error'));
    for (const reason of [new TypeError('Failed to fetch'),new Error('Command exited with code 1')]) {
      dispatchEvent(new PromiseRejectionEvent('unhandledrejection',{reason,promise:Promise.resolve()}));
    }
  });
  assert.equal(await dialog.count(),0);
  const fail = () => page.evaluate(() => dispatchEvent(new ErrorEvent('error',{error:new Error('private stack')})));
  await fail();
  assert.match(await dialog.innerText(),/An internal error occurred/);
  await page.keyboard.press('Enter');
  await dialog.waitFor({state:'hidden'});
  assert.deepEqual(await requests(page),[]);
  await fail();
  await open.click();
  const [first] = await requests(page);
  assert.equal(first.url,forms.bug);
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  await appOf(page).locator('#input').evaluate(input => {
    const view = input.ownerDocument.defaultView;
    view.dispatchEvent(new view.ErrorEvent('error',{error:new view.Error('private /home/ada/file.js')}));
  });
  await answer(page,first.id,false);
  assert.ok(!await dialog.locator('.feedback-error').isVisible());
  await dialog.locator('textarea').fill('Chat closed');
  await open.click();
  const second = (await requests(page)).at(-1);
  assert.equal(second.url,forms.bug+'?title=Chat%20closed');
  await answer(page,second.id,false);
  await dialog.locator('.feedback-error').waitFor();
  assert.equal(await dialog.locator('textarea').inputValue(),'Chat closed');
  await dialog.getByRole('button',{name:'Try again'}).click();
  const sent = await requests(page);
  assert.equal(sent.length,3);
  assert.equal(sent.at(-1).url,second.url);
  await answer(page,sent.at(-1).id,true);
  await dialog.locator('[value=open]:enabled').waitFor();
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  await fail();
  await dialog.getByRole('checkbox').check();
  await dialog.locator('[value=cancel]').click();
  await dialog.waitFor({state:'hidden'});
  await fail();
  assert.equal(await dialog.count(),0);
  assert.deepEqual(await requests(page),sent);
}

async function restart(context) {
  const off = await start(context,{crash:'1.2.2'});
  assert.equal(await off.locator('.feedback').count(),0);
  await off.locator('#feedback').click();
  await off.locator('.feedback [value=bug]').click();
  await off.locator('.feedback [value=cancel]').click();
  assert.deepEqual(await requests(off),[]);
  await off.evaluate(() => fromApp({type:'agents',message:{op:'ready',agents:[{id:'pi',name:'Pi'}],home:'/home/ada',settings:{summaries:{agents:{}}}}}));
  await off.locator('#foot button[title^="Settings"]').click();
  await off.locator('#sections [data-section=questions]').click();
  const ask = appOf(off).locator('[data-question=feedback]');
  assert.ok(!await ask.isChecked());
  await ask.check();
  await off.close();
  const next = await start(context,{crash:'1.2.2'},360);
  await next.locator('.feedback').waitFor();
  assert.match(await next.locator('.feedback').innerText(),/Circus closed unexpectedly/);
  await next.keyboard.press('Escape');
  await next.locator('.feedback').waitFor({state:'hidden'});
  assert.deepEqual(await requests(next),[]);
  await next.close();
  const normal = await start(context,{outside:false});
  assert.equal(await normal.locator('.feedback').count(),0);
  await normal.locator('#feedback').click();
  await normal.locator('.feedback [value=idea]').click();
  await normal.locator('.feedback [value=open]').click();
  await normal.locator('.feedback [value=open]:enabled').waitFor();
  assert.deepEqual(await requests(normal),[{type:'outside',url:forms.idea}]);
  await normal.close();
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const context = await browser.newContext({permissions:['clipboard-read','clipboard-write']});
    const page = await start(context);
    await appOf(page).locator('#input').fill('private message');
    await manual(page);
    await page.setViewportSize({width:360,height:760});
    await page.locator('#foot').waitFor({state:'hidden'});
    await page.locator('#sidebarToggle').click();
    await manual(page);
    await page.close();
    await attachments(context);
    const failed = await start(context);
    await incidents(failed);
    await failed.close();
    await restart(context);
    assert.deepEqual(errors,[]);
    console.log('Feedback opens only the reviewed draft. Error offers respect the setting across starts.');
  } finally {
    await browser.close();
  }
})().catch(error => {console.error(error,errors);process.exitCode = 1});
