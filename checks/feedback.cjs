// The page can ask Windows to open a form. No check posts to GitHub.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative} = require('./lib/native.cjs');

const project = 'https://github.com/alexshpunt/circus-app/';
const issue = report => project + 'issues/new?body=' + encodeURIComponent(report);
const report = 'Version: Circus 1.2.3';
const forms = {bug:issue(report),idea:project+'discussions/new?category=ideas',other:project+'discussions/new?category=general'};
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
      if (kind === 'bug') {
        assert.equal(await dialog.locator('.card-body').textContent(),report);
        await press(dialog.getByTitle('Copy report'));
        await dialog.getByText('Copied',{exact:true}).waitFor();
        assert.equal(await page.evaluate(() => navigator.clipboard.readText()),report);
      } else {
        assert.equal(await dialog.locator('.card-body').count(),0);
      }
      await press(button('back'));
      await press(button(kind));
      assert.equal((await requests(page)).length,before);
      const title = 'Title & #1',description = 'Line 1\nLine 2 + ?';
      if (keys) {
        await dialog.locator('[name=title]').fill(title);
        await dialog.locator('[name=description]').fill(description);
        if (kind === 'bug') await dialog.locator('[name=steps]').fill('Press /');
      }
      await press(button('open'));
      const sent = await requests(page);
      assert.equal(sent.length,before+1);
      const request = sent.at(-1);
      if (keys) {
        const expected = new URL(url),actual = new URL(request.url);
        expected.searchParams.set('title',title);
        expected.searchParams.set('body',kind === 'bug' ? description+'\n\nSteps to reproduce:\nPress /\n\n'+report : description);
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
  await get('[name=description]').fill('Search closed');
  await get('.feedback-diagnostics summary').press('Enter');
  await page.waitForFunction(() => messages.some(m => m.op === 'snapshot'));
  await reply('snapshot',source);
  await get('[name=time]').waitFor();
  assert.equal(await get('input:checked').count(),0);
  assert.doesNotMatch(await form.innerText(),/private/);
  for (const name of ['time','component','code','Windows','RAM','Architecture','WebView2','Circus']) await get('[name='+name+']').check();
  await get('[name=RAM]').uncheck();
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
  const picture = {name:'private.png',mimeType:'image/png',buffer:Buffer.concat([png,Buffer.from('private')])};
  await get('input[type=file]').setInputFiles([picture,picture]);
  await get('.pictures img').nth(1).waitFor();
  const preview = await get('.pictures img').first().getAttribute('src');
  picture.buffer.fill(0);
  assert.ok(!Buffer.from(preview.split(',')[1],'base64').includes('private'));
  const save = async () => {
    await get('[value=generate]').click();
    const saved = await last('save');
    assert.equal(saved.events,events);
    assert.equal(saved.system,'Windows: 11\nArchitecture: X64\nCircus: 1.2.3\nWebView2: 130.0');
    assert.equal(saved.report,'Search closed\n\n'+report);
    assert.equal(saved.report,await get('.feedback-fields .feedback-preview').textContent());
    return saved;
  };
  assert.deepEqual((await save()).pictures,[preview,preview]);
  await reply('save',{bytes:28000000,name:null});
  await get('.feedback-files [role=alert]').filter({hasText:'25 MB'}).waitFor();
  await get('.pictures button').first().click();
  const data = await save();
  assert.deepEqual(data.pictures,[preview]);
  await reply('save',null,'private error');
  await get('.feedback-files [role=alert]').filter({hasText:'Could not save'}).waitFor();
  await save();
  const zip = process.env.FEEDBACK_WRITER ? await writeReport(data) : {name:'report.zip',bytes:829};
  await reply('save',{name:zip.name,bytes:zip.bytes});
  await get('.zip-file').waitFor();
  assert.match(await form.innerText(),/Anyone with the link/);
  await get('[value=open]').click();
  const request = (await requests(page)).at(-1);
  assert.equal(request.url,issue(data.report));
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
  await get('[value=generate]').click();
  assert.equal((await last('save')).events,events+'\n10:12 App JS_APP');
  await reply('save',{name:zip.name,bytes:zip.bytes});
  await get('.zip-file').waitFor();
  await state({enabled:false,recording:false,dumps:false});
  await get('.zip-file').waitFor({state:'hidden'});
  assert.equal(await get('.feedback-fields .feedback-preview').textContent(),'Search closed');
  await get('[value=generate]').click();
  const plain = await last('save');
  assert.deepEqual([plain.report,plain.system,plain.events,plain.pictures],['Search closed','','',[preview]]);
  await get('[name=description]').fill('New description');
  await reply('save',{name:'old.zip',bytes:200});
  await get('[value=generate]:enabled').waitFor();
  assert.ok(!await get('.zip-file').isVisible());
  await page.keyboard.press('Escape');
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
  const heading = report+'\nComponent: App window\nError code: JS_ERROR';
  assert.equal(await dialog.locator('.card-body').textContent(),heading);
  await page.keyboard.press('Enter');
  await dialog.waitFor({state:'hidden'});
  assert.deepEqual(await requests(page),[]);
  await fail();
  await open.click();
  const [first] = await requests(page);
  assert.equal(first.url,issue(heading));
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  await appOf(page).locator('#input').evaluate(input => {
    const view = input.ownerDocument.defaultView;
    view.dispatchEvent(new view.ErrorEvent('error',{error:new view.Error('private /home/ada/file.js')}));
  });
  await answer(page,first.id,false);
  assert.ok(!await dialog.locator('.feedback-error').isVisible());
  const chat = report+'\nComponent: Chat\nError code: JS_ERROR';
  assert.equal(await dialog.locator('.card-body').textContent(),chat);
  await open.click();
  const second = (await requests(page)).at(-1);
  assert.equal(second.url,issue(chat));
  await answer(page,second.id,false);
  await dialog.locator('.feedback-error').waitFor();
  await dialog.getByTitle('Copy report').click();
  await dialog.getByText('Copied',{exact:true}).waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()),chat);
  await dialog.getByText('Try again',{exact:true}).click();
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
  assert.equal(await next.locator('.feedback .card-body').textContent(),'Version: Circus 1.2.2\nComponent: App window\nError code: WINDOW_EXIT');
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
