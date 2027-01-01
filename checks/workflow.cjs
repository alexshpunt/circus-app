// Settings → Workflow: the user describes kinds of helpers, and the agent host gets the list. The list survives a host that
// refuses it, and an older host has no profiles.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative} = require('./lib/native.cjs');

const errors = [];
async function openPage(browser, width) {
  const page = await browser.newPage({viewport:{width,height:800}});
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  return page;
}
async function openWorkflow(page) {
  const app = appOf(page);
  await page.keyboard.press('Control+,');
  await app.locator('#sections').getByRole('button',{name:'Workflow'}).click();
  return partsOf(app);
}
function partsOf(app) {
  const box = app.locator('.workflow'),field = name => box.locator(`form [name=${name}]`);
  return {
    app,box,field,
    names:() => box.locator('ul .who').allInnerTexts(),
    row:name => box.locator('ul>li').filter({has:app.locator('.who',{hasText:name})}),
    press:(name, inside = box) => inside.getByRole('button',{name,exact:true}).click(),
    choose:text => app.locator('.pop.show .pop-row',{hasText:text}).first().click(),
    choice:(label, part) => box.getByRole('group',{name:label}).locator(`[data-do=${part}]`),
    error:name => box.locator(`form [data-error=${name}]`).innerText(),
    hasFocus:locator => locator.evaluate(element => element === document.activeElement)
  };
}

async function checkSample(browser) {
  const page = await openPage(browser,1280);
  await page.goto(pathToFileURL('prototype.html').href + '#projects');
  await appOf(page).locator('#chat').waitFor({state:'attached'});
  const {box,field,names,row,press,choose,choice,error,hasFocus} = await openWorkflow(page);
  assert.deepEqual(await names(),['Coder','Scout','Reviewer']);
  assert.match(await row('Coder').locator('.runs').innerText(),/^Pi · gpt-6\.2-sol · high\s+Fallback: Claude Code · claude-sonnet-5-5 · medium$/);

  await press('New profile…');
  assert.ok(await hasFocus(field('name')));
  await press('Save');
  assert.notEqual(await error('name'),'');
  assert.notEqual(await error('description'),'');
  await field('name').fill(' scout ');
  await field('description').fill('Reads the documentation of a library.');
  await page.keyboard.press('Tab');
  await field('name').press('Enter');
  assert.equal(await error('name'),'There is already a profile scout.');
  await field('name').fill('Librarian');

  await choice('Runs on','agent').click();
  await choose('Claude Code');
  assert.equal(await choice('Runs on','level').isVisible(),false,'a level without a model');
  await choice('Runs on','model').click();
  await choose('claude-haiku');
  assert.equal((await choice('Runs on','level').innerText()).trim(),'medium');
  await choice('Runs on','model').click();
  await choose('Its usual model');
  assert.equal((await choice('Runs on','model').innerText()).trim(),'Its usual model');
  assert.equal(await choice('Runs on','level').isVisible(),false,'the level of a model that is not chosen any more');
  await choice('Runs on','model').click();
  await choose('claude-haiku');
  await choice('Fallback','agent').click();
  await choose('Codex');
  assert.match(await choice('Fallback','agent').innerText(),/Codex/);
  await press('Save');
  assert.deepEqual(await names(),['Coder','Scout','Reviewer','Librarian']);
  assert.match(await row('Librarian').locator('.runs').innerText(),/^Claude Code · claude-haiku-5-5 · medium\s+Fallback: Codex$/);
  assert.ok(await hasFocus(row('Librarian').locator('[data-edit]')));

  // The form keeps its text while the user looks at another page of the settings.
  await press('Edit',row('Scout'));
  await field('instructions').fill('Answer with paths.');
  await appOf(page).locator('#sections').getByRole('button',{name:'Extensions'}).click();
  await appOf(page).locator('#sections').getByRole('button',{name:'Workflow'}).click();
  assert.equal(await field('instructions').inputValue(),'Answer with paths.');
  await appOf(page).locator('#settings .breadcrumbs').getByTitle('Back to Workflow').click();
  assert.ok(await hasFocus(row('Scout').locator('[data-edit]')));
  await press('Edit',row('Scout'));
  assert.equal(await field('instructions').inputValue(),'','a cancelled change stays');
  await page.keyboard.press('Escape');
  assert.ok(await hasFocus(row('Scout').locator('[data-edit]')));
  await press('New profile…');
  await appOf(page).locator('.back').click();
  assert.ok(await hasFocus(box.locator('[data-do=add]')));

  await row('Scout').locator('[data-more]').click();
  await choose('Move up');
  assert.deepEqual(await names(),['Scout','Coder','Reviewer','Librarian']);
  assert.ok(await hasFocus(row('Scout').locator('[data-more]')));
  for (const name of await names()) {
    await row(name).locator('[data-more]').click();
    await choose('Remove');
  }
  assert.ok(await hasFocus(box.locator('[data-do=add]')));
  assert.match(await box.locator('[data-note]').innerText(),/^No profiles yet/);
  await page.close();
}

// Plays the app with an agent that tells its models only after its start. The host refuses the list while refuses is set.
function playHost(profiles) {
  const send = message => fromApp({type:'agents',message});
  let settings = {summaries:{enabled:false,prompt:null,agents:{}},extensions_off:[],...(profiles && {profiles})};
  const model = {id:'model',category:'model',type:'select',currentValue:'small',options:[{value:'small',name:'Small'},{value:'tiny',name:'Tiny'}]};
  const ready = () => send({op:'ready',agents:[{id:'pi',name:'Pi',options:[model]}],home:'/home/user',folders:['~'],settings});
  window.savedSettings = [];
  window.playApp = message => {
    if (message.op === 'join') return ready();
    if (message.op !== 'change_settings') return;
    if (window.refuses) return send({op:'error',id:message.id,message:'The disk is full'});
    savedSettings.push(settings = message.settings);
    ready();
    send({op:'done',id:message.id});
  };
  const {webview} = chrome,{postMessage} = webview;
  webview.postMessage = message => {
    postMessage(message);
    if (message.type === 'agents') setTimeout(playApp,0,message.message);
  };
  // Settings has the page only when the host has answered.
  return playApp({op:'join'});
}
async function checkHost(browser) {
  const page = await openPage(browser,560);
  await openNative(page,{agents:true});
  const coder = {name:'Coder',description:'Writes code',agent:'pi',model:'openai/large',effort:'high',instructions:'Test it.'};
  await page.evaluate(playHost,[coder]);
  await page.keyboard.press('Control+,');
  const {app,box,field,row,press,error} = partsOf(appOf(page));
  await app.locator('#settings .settings-body>nav').getByRole('button',{name:'Workflow'}).click();
  assert.equal(await row('Coder').locator('.runs').innerText(),'Pi · openai/large · high');
  assert.ok(await app.locator('.settings-page').evaluate(view => view.scrollWidth <= view.clientWidth),'the page is wider than the window');

  await press('Edit',row('Coder'));
  // The agent tells only the names of its models, so no space stays free for facts.
  await box.getByRole('group',{name:'Runs on'}).locator('[data-do=model]').click();
  assert.deepEqual(await app.locator('.pop.show .pop-row').allInnerTexts(),['Its usual model','Small','Tiny']);
  const free = await app.locator('.pop.show').evaluate(menu =>
    menu.getBoundingClientRect().bottom - [...menu.querySelectorAll('.pop-row')].at(-1).getBoundingClientRect().bottom);
  assert.ok(free < 12,`${free} px are empty below the last model`);
  await page.keyboard.press('Escape');
  await field('name').fill('Writer');
  await page.evaluate(() => {window.refuses = true});
  await press('Save');
  await box.locator('form [data-error=save]').filter({hasText:'The disk is full'}).waitFor();
  assert.equal(await field('name').inputValue(),'Writer');
  await page.evaluate(() => {window.refuses = false});
  await press('Save');
  await row('Writer').waitFor();
  assert.equal(await error('save'),'');
  const [saved,...others] = await page.evaluate(() => savedSettings);
  assert.deepEqual([saved.profiles,others.length],[[{...coder,name:'Writer'}],0]);
  assert.ok('summaries' in saved,'the other settings are lost');
  await page.close();
}
async function checkOlderHost(browser) {
  const page = await openPage(browser,1280);
  await openNative(page,{agents:true});
  await page.evaluate(playHost);
  const {box} = await openWorkflow(page);
  assert.match(await box.locator('[data-note]').innerText(),/Update it/);
  assert.equal(await box.locator('[data-do=add]').isVisible(),false);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    await checkSample(browser);
    await checkHost(browser);
    await checkOlderHost(browser);
    assert.deepEqual(errors,[]);
    console.log('The user describes kinds of helpers in Settings → Workflow, and nothing typed is lost when the host refuses them.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
