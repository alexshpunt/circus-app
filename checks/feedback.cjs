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
      await press(button('open'));
      const sent = await requests(page);
      assert.equal(sent.length,before+1);
      const request = sent.at(-1);
      assert.equal(request.url,url);
      assert.ok(await button('open').isDisabled());
      await answer(page,request.id,true);
      await dialog.waitFor({state:'hidden'});
    }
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
  await normal.locator('.feedback').waitFor({state:'hidden'});
  assert.deepEqual(await requests(normal),[{type:'outside',url:forms.idea}]);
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
