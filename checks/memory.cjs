// The tab Memory: the tree, the page of a record, the ways through it, delete and undo, the rows in the answers and the
// global memory.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf,putGuideAway} = require('./lib/app.cjs');
const {openView} = require('./lib/panel.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const {projectRow} = require('./lib/projects.cjs');
const uneven = require('./lib/gaps.cjs');

const PROTOTYPE = pathToFileURL('prototype.html').href + '#projects';
const errors = [],shots = process.env.SHOTS;
async function shot(page, name) {
  if (!shots) return;
  const places = [page,appOf(page)];
  for (const [look,theme] of [['dark','ink'],['light','paper']]) {
    await Promise.all(places.map(place => place.locator('html').first().evaluate((root, theme) => {root.dataset.theme = theme},theme)));
    await page.waitForTimeout(300);
    await page.screenshot({path:`${shots}/memory-${name}-${look}.png`});
  }
}
/** The parts of the page that a check uses. */
function partsOf(page) {
  const app = appOf(page),tab = app.locator('#docMemory'),content = tab.locator('.memory-page'),tree = tab.locator('.file-tree');
  return {
    app,tab,content,tree,
    title:text => content.locator('.memory-title').getByText(text,{exact:true}),
    row:name => tree.locator('.tree-row').filter({has:page.locator('bdi').getByText(name,{exact:true})}),
    lead:text => content.locator('.memory-row').filter({hasText:text}),
    press:name => content.getByRole('button',{name,exact:true}),
    note:number => app.locator(`[data-memory="${number}"]`),
    write:(number, changes, chat) => page.evaluate(([number,changes,chat]) => window.runner.sampleMemory.write(number,changes,chat),[number,changes,chat]),
    async open(name) {
      await app.locator('#projects .row').filter({has:page.locator('.name').getByText(name,{exact:true})}).first().locator('.primary').click();
      await app.locator('#paneTitle').filter({hasText:name}).waitFor();
    }
  };
}
const isEven = async app => assert.deepEqual((await app.locator('body').evaluate(uneven)).problems,[]);

/** The tree next to the page. */
async function checkWide(page) {
  const {app,tab,content,tree,title,row,lead,press,open} = partsOf(page);
  await app.locator('#projects').waitFor();
  await open('Website');
  await openView(app,'Memory');
  await row('Pricing').waitFor();
  assert.equal(await tab.locator('.review-head').isVisible(),false,'the tree alone has no way back');
  assert.equal(await tree.locator('.pop-filter').isVisible(),false);
  await isEven(app);
  await shot(page,'tree');

  // A record with a link, and with its history.
  await row('Pricing').click();
  await title('Pricing').waitFor();
  await row('Trial').click();
  await title('Trial').waitFor();
  assert.equal(await tree.isVisible(),true);
  assert.equal(await press('Delete').count(),1);
  assert.equal(await content.locator('input,textarea,select').count(),0,'a record has no fields');
  await lead('Corrected by this chat').filter({hasText:'Before: The trial asks for a card at the start'}).waitFor();
  await lead('Yearly price').waitFor();
  await isEven(app);
  await shot(page,'record');
  await content.locator('.memory-text .memory-link').getByText('Trial offers').click();
  await title('Trial offers').waitFor();
  await page.keyboard.press('Escape');
  await title('Trial').waitFor();

  // A folder has a page. Home leads to the tree from each place, with the folders as they were.
  await row('Payments').click();
  await title('Payments').waitFor();
  await lead('Retries').click();
  await title('Retries').waitFor();
  await tab.locator('[data-home]').click();
  await content.waitFor({state:'hidden'});
  assert.equal(await row('Retries').isVisible(),true,'the open folder stays open');
  assert.equal(await tab.locator('.review-head').isVisible(),false);

  // The last changes by day.
  await row('Recent changes').click();
  await title('Recent changes').waitFor();
  assert.deepEqual((await content.locator('.card-name').allTextContents()).slice(0,2),['Today','Yesterday']);
  await isEven(app);
  await shot(page,'recent');

  // Behind another tab it takes no clicks.
  await openView(app,'Files');
  await tab.waitFor({state:'hidden'});
  await openView(app,'Memory');

  // A press on the chat of a change opens it.
  await row('Retries').click();
  await lead('Added by Backend').click();
  await app.locator('#paneTitle').filter({hasText:'Backend'}).waitFor();
}

/** Delete, undo, a fault, an agent that was faster, and the rows in the answer. */
async function checkChanges(page) {
  const {app,tab,content,title,row,press,note,write,open} = partsOf(page);
  const setCore = facts => page.evaluate(facts => {Object.assign(window.runner.sampleMemory,facts)},facts);
  await app.locator('#projects').waitFor();
  await open('Website');
  const first = note(1);
  await first.filter({hasText:'Remembered'}).filter({hasText:'Development / Pricing'}).waitFor();
  await first.locator('summary').click();
  await shot(page,'note');
  await first.getByRole('button',{name:'Show in Memory'}).click();
  await title('Yearly price').waitFor();

  await setCore({writes:500});
  await press('Delete').click();
  await content.getByText('Circus Core did not answer.').waitFor();
  await shot(page,'fault');
  await press('Delete').click();
  await content.getByText('Deleted. No agent finds it any more.').waitFor();
  assert.equal(await row('Yearly price').count(),0);
  // Undo takes the place of Delete. The page draws twice, so a button that was found can be gone.
  await content.locator('button:focus').getByText('Undo',{exact:true}).waitFor();
  await first.getByText('The record changed again after this.').waitFor();
  await shot(page,'deleted');
  await content.locator('.memory-row.is-plain').filter({hasText:'Deleted by you'}).waitFor();
  await press('Undo').click();
  await press('Delete').waitFor();
  await row('Yearly price').waitFor();

  // What an agent does shows at once, in the page and in its chat.
  const {number} = await write(null,{catalog:'Development/Releases',name:'Changelog',summary:'The changelog is for customers'},'Website');
  await row('Changelog').waitFor({state:'attached'});
  const added = note(number).first();
  await added.filter({hasText:'Development / Releases'}).waitFor();
  await added.locator('summary').click();
  await added.getByRole('button',{name:'Undo'}).click();
  await added.filter({hasText:'Not remembered'}).waitFor();
  assert.equal(await row('Changelog').count(),0);
  await added.getByRole('button',{name:'Do it again'}).click();
  await added.locator('strong').getByText('Remembered',{exact:true}).waitFor();
  await row('Changelog').waitFor({state:'attached'});
  await added.getByRole('button',{name:'Undo'}).waitFor();

  // The user decided about an older version.
  await setCore({delay:600});
  await press('Delete').click();
  await write(1,{summary:'The yearly price is the first one'},'Backend');
  await content.getByText('An agent changed this record first.').waitFor();
  await setCore({delay:0});
  await content.locator('.memory-summary').getByText('The yearly price is the first one').waitFor();
}

/** The panel has no room for the tree next to the page. */
async function checkNarrow(page) {
  const {app,tab,content,tree,title,row,lead,open} = partsOf(page);
  await app.locator('#projects').waitFor();
  await open('Website');
  await openView(app,'Memory');
  await row('Pricing').click();
  assert.equal(await content.isVisible(),false,'a press on a folder only folds it');
  await row('Yearly price').click();
  await title('Yearly price').waitFor();
  assert.equal(await tree.isVisible(),false);
  await isEven(app);
  await shot(page,'narrow-record');
  await lead('Added by this chat').click();
  await tab.locator('[data-back]').click();
  await row('Yearly price').waitFor();
  assert.equal(await row('Yearly price').evaluate(element => element === document.activeElement),true,'the way back leads to the row');
  await shot(page,'narrow-tree');
}

/** The global memory next to the one of the project. Nobody chooses who reads them. */
async function checkGlobal(page) {
  const {app,content,title,row,open} = partsOf(page);
  await app.locator('#projects').waitFor();
  await open('Website');
  await openView(app,'Memory');
  await row('Global').click();
  await title('Global').waitFor();
  await content.getByText('All agents read this').waitFor();
  assert.equal(await content.getByRole('checkbox').count(),0);
  await shot(page,'global');
}

/** Which records came with the message, and the model that picks them: its key, a key that does not work, and nobody. */
async function checkRecall(page) {
  const {app,open,title} = partsOf(page);
  await open('Website');
  const got = app.locator('.change-row').filter({hasText:'From the memory'});
  await got.locator('summary').click();
  await shot(page,'recall');
  await got.getByRole('button',{name:'Trial offers'}).click();
  await title('Trial offers').waitFor();

  await page.evaluate(() => {window.runner.sampleMemory.decisions.local = {state:'loading',received:120e6,total:278e6}});
  await page.keyboard.press('Control+,');
  await app.locator('#sections').getByRole('button',{name:'Memory',exact:true}).click();
  const settings = app.locator('.memory-recall'),pick = settings.locator('[data-picker] .settings-pick'),choose = async name => {
    await pick.click();
    await app.locator('.pop.show .pop-row').filter({hasText:name}).click();
  };
  await settings.getByText('120 of 278 MB').waitFor();
  await isEven(app);
  await shot(page,'recall-settings');
  await page.evaluate(() => {window.runner.sampleMemory.decisions.local.state = 'ready'});
  await settings.getByText('120 of 278 MB').waitFor({state:'detached'});

  await choose('OpenRouter');
  const key = settings.locator('input[type=password]');
  await key.fill('discard');
  await key.press('Escape');
  await key.waitFor({state:'detached'});
  await choose('OpenRouter');
  assert.equal(await key.inputValue(),'');
  await key.fill('wrong');
  await key.press('Enter');
  await settings.getByRole('alert').filter({hasText:'OpenRouter'}).waitFor();
  assert.equal(await key.inputValue(),'wrong');
  await shot(page,'recall-key');
  await key.fill('right');
  await key.press('Enter');
  await key.waitFor({state:'detached'});
  await pick.filter({hasText:'Jev · OpenRouter'}).waitFor();
  const chosen = () => page.evaluate(() => window.runner.sampleMemory.decisions.chosen);
  assert.equal(await chosen(),'openrouter');
  await choose('Add a model');
  const own = settings.locator('.model-form'),field = name => own.locator(`input[name=${name}]`);
  for (const [name,value] of Object.entries({name:'Team judge',about:'Knows our words',address:'http://127.0.0.1:8000',model:'judge-1',key:'wrong'})) await field(name).fill(value);
  await shot(page,'recall-model');
  await field('key').press('Enter');
  await own.getByRole('alert').filter({hasText:'127.0.0.1:8000'}).waitFor();
  assert.equal(await field('name').inputValue(),'Team judge');
  await field('key').fill('');
  await own.locator('.settings-pick').click();
  await app.locator('.pop.show .pop-row').filter({hasText:'OpenAI Decisions'}).click();
  await own.getByRole('button',{name:'Save'}).click();
  await pick.filter({hasText:'Team judge · 127.0.0.1:8000'}).waitFor();
  await own.waitFor({state:'hidden'});
  await isEven(app);
  await settings.getByRole('button',{name:'Change model'}).click();
  assert.equal(await field('about').inputValue(),'Knows our words');
  await own.locator('.settings-pick').filter({hasText:'OpenAI Decisions'}).waitFor();
  await own.press('Escape');
  await own.waitFor({state:'hidden'});
  await settings.getByRole('button',{name:'Change model'}).click();
  await own.getByRole('button',{name:'Remove'}).click();
  await settings.getByText('No text leaves the computer for this').waitFor();
  assert.equal(await chosen(),'local');
  await choose('Nobody');
  await settings.getByText('get no records by themselves').waitFor();
  assert.equal(await chosen(),null);
}

/** A record that the try found: its text, its place in the memory, and the way back. */
async function checkTriedRecord(page, found) {
  const {app} = partsOf(page),box = app.locator('.settings-memory'),content = box.locator('.memory-page'),title = text => content.locator('.memory-title').getByText(text,{exact:true});
  const name = text => found.getByRole('button',{name:text,exact:true}),hasFocus = item => item.evaluate(node => node === document.activeElement);
  // The head is the same for each step of the settings.
  const isEvenBelowHead = async () => assert.deepEqual((await box.evaluate(uneven)).problems.filter(problem => !problem.includes('page-back')),[]);
  const scroll = () => app.locator('.settings-page').evaluate(node => node.scrollTop);
  await found.getByText('Decision model 0.8 s').scrollIntoViewIfNeeded();
  await shot(page,'recall-tried');
  await name('Trial').scrollIntoViewIfNeeded();
  const top = await scroll();
  await name('Trial').click();
  await title('Trial').waitFor();
  assert.equal(await found.isVisible(),false,'the record takes the place of the settings');
  assert.equal(await scroll(),0);
  assert.equal(await content.locator('.memory-text').isVisible(),true);
  assert.equal(await content.getByRole('button',{name:'Delete',exact:true}).count(),1);
  await isEvenBelowHead();
  await shot(page,'recall-record');

  // The catalog has all records of this place, and each one opens.
  await content.locator('.memory-crumbs').getByRole('button',{name:'Pricing',exact:true}).click();
  await title('Pricing').waitFor();
  await content.locator('.memory-row').filter({hasText:'Yearly price'}).waitFor();
  await shot(page,'recall-catalog');
  await content.locator('.memory-row').filter({hasText:'Yearly price'}).click();
  await title('Yearly price').waitFor();
  await page.keyboard.press('Escape');
  await title('Pricing').waitFor();
  await page.keyboard.press('Escape');
  await title('Trial').waitFor();
  await page.keyboard.press('Escape');
  await found.waitFor();
  assert.equal(await content.isVisible(),false);
  assert.equal(await hasFocus(name('Trial')),true,'the user is back at the record');
  assert.equal(await scroll(),top);

  // With the keyboard, and straight back from any depth.
  await name('Yearly price').press('Enter');
  await title('Yearly price').waitFor();
  await content.locator('.memory-crumbs').getByRole('button',{name:'Development',exact:true}).press('Enter');
  await title('Development').waitFor();
  await app.locator('.breadcrumbs').getByRole('button',{name:'Memory',exact:true}).filter({visible:true}).click();
  await found.waitFor();
  assert.equal(await hasFocus(name('Yearly price')),true);

  // In a narrow window.
  await name('Trial').click();
  await title('Trial').waitFor();
  await page.setViewportSize({width:760,height:900});
  await isEvenBelowHead();
  await shot(page,'recall-record-narrow');
  await page.setViewportSize({width:1900,height:1000});

  // The chat that wrote the record takes the place of the settings, also when it is the one behind them. They stay as they were.
  await content.getByRole('button',{name:'Website',exact:true}).click();
  await box.waitFor({state:'hidden'});
  await app.locator('#paneTitle').filter({hasText:'Website'}).waitFor();
  await page.keyboard.press('Control+,');
  await title('Trial').waitFor();
  await page.keyboard.press('Escape');
  await found.waitFor();
}

/** How the records are picked, for all projects and for one, and what an agent would get for a message. */
async function checkRules(page) {
  const {app,open} = partsOf(page),settings = app.locator('.memory-recall'),rules = settings.locator('.recall-rules'),trial = settings.locator('.recall-trial'),found = trial.locator('.recall-found');
  const now = project => page.evaluate(project => {
    const {decisions} = window.runner.sampleMemory;
    return project ? decisions.projects[project] : decisions;
  },project);
  const row = key => rules.locator(`[data-row=${key}]`),choose = async (pick, name) => {
    await pick.click();
    await app.locator('.pop.show .pop-row').filter({hasText:name}).first().click();
  };
  const scope = name => choose(settings.locator('.recall-scope .settings-pick'),name),own = settings.locator('.recall-scope').getByRole('checkbox');
  const tryIt = async text => {
    await trial.locator('textarea').fill(text);
    await trial.getByRole('button',{name:'Try',exact:true}).click();
    await found.locator('[data-stale]').waitFor({state:'hidden'});
  };
  const names = () => found.locator('li .settings-what>span').allTextContents();
  await app.locator('#projects').waitFor();
  // The first chat of the prototype is a recording and has no memory.
  await open('Website');
  await page.keyboard.press('Control+,');
  await app.locator('#sections').getByRole('button',{name:'Memory',exact:true}).click();
  await rules.waitFor();

  await choose(trial.locator('.settings-pick'),'Development');
  await tryIt('Which price has the trial for a year?');
  await found.getByText('96% sure').waitFor();
  assert.deepEqual(await names(),['Yearly price','Trial']);
  await found.getByText('Decision model 0.8 s').waitFor();
  await checkTriedRecord(page,found);
  await choose(row('most').locator('.settings-pick'),'1');
  await found.locator('[data-stale]').waitFor();
  await tryIt('Which price has the trial for a year?');
  assert.deepEqual(await names(),['Yearly price']);

  // With the keyboard too. Two fast presses are both there in the end.
  await row('catalogs').locator('.recall-open').press('Enter');
  for (const name of ['Pricing','Books']) await row('catalogs').getByRole('checkbox',{name,exact:true}).press('Space');
  await row('catalogs').getByText('7 of 9').waitFor();
  await page.waitForFunction(() => window.runner.sampleMemory.decisions.rules.catalogs_off.length === 2);
  await row('kinds').locator('.recall-open').click();
  await row('kinds').getByRole('checkbox',{name:'Lesson'}).click();
  await row('kinds').getByText('5 of 6').waitFor();
  await isEven(app);
  await shot(page,'recall-rules');
  await choose(row('strictness').locator('.settings-pick'),'Only sure ones');

  // A text that is not saved stays after a fault, and Cancel takes it back.
  const wishes = row('wishes').locator('textarea'),save = row('wishes').getByRole('button',{name:'Save'});
  await wishes.fill('Leave out lessons.');
  await page.evaluate(() => {window.runner.sampleMemory.writes = 500});
  await save.click();
  await rules.getByRole('alert').filter({hasText:'Not saved'}).waitFor();
  assert.equal(await wishes.inputValue(),'Leave out lessons.');
  await save.click();
  await page.waitForFunction(() => window.runner.sampleMemory.decisions.rules.wishes === 'Leave out lessons.');
  await wishes.fill('Something else');
  await row('wishes').getByRole('button',{name:'Cancel'}).click();
  assert.equal(await wishes.inputValue(),'Leave out lessons.');
  assert.deepEqual((await now()).rules,{most:1,strictness:'sure',wishes:'Leave out lessons.',catalogs_off:['Development/Pricing','global/Books'],kinds_off:['lesson']});

  // The project begins with the choice for all, and then has its own.
  await scope('Development');
  await settings.getByText('Its agents get records as in all projects.').waitFor();
  assert.equal(await rules.isVisible(),false);
  await own.click();
  await rules.waitFor();
  assert.equal(await settings.getByText('Records come with each message').isVisible(),false,'the switch is for all projects');
  await choose(row('most').locator('.settings-pick'),'20');
  await choose(settings.locator('[data-picker] .settings-pick'),'This computer');
  await settings.getByText('No text leaves the computer for this').waitFor();
  assert.equal(await row('strictness').isVisible() || await wishes.isVisible(),false,'nothing checks the records');
  await row('most').locator('.settings-value>span').first().filter({hasText:'5'}).waitFor();
  assert.deepEqual([(await now()).chosen,(await now()).rules.most,(await now('Development')).chosen,(await now('Development')).rules.most],['typesafe',1,'local',20]);
  await isEven(app);
  await shot(page,'recall-project');
  // An extension for this project. The page shows only the settings that it reads.
  await choose(settings.locator('[data-picker] .settings-pick'),'By topic');
  await settings.getByText('go to the extension topics, which can send them on').waitFor();
  assert.equal(await row('strictness').isVisible() || await wishes.isVisible(),false,'the extension reads neither');
  await tryIt('On which day is the release?');
  await found.getByText('Extension 3 ms').waitFor();
  assert.deepEqual(await names(),['Release day']);
  assert.equal(await found.getByText('Not checked').count(),0);
  assert.deepEqual([(await now()).chosen,(await now('Development')).chosen],['typesafe','extension:topics']);
  await shot(page,'recall-extension');
  await own.click();
  await rules.waitFor({state:'hidden'});
  assert.equal(await now('Development'),undefined);
  await scope('All projects');
  await rules.waitFor();
}

/** The switch in Settings, the choice of one chat, and the signs that start the models before a message. */
async function checkSwitch(page) {
  const {app,open} = partsOf(page),field = app.locator('#input'),card = app.locator('.chat-options'),choice = name => card.locator('.chat-recall').getByRole('button',{name,exact:true});
  const settings = app.locator('.memory-recall'),power = settings.locator('[data-picker]').getByRole('checkbox');
  const inSettings = async run => {
    await page.keyboard.press('Control+,');
    await app.locator('#sections').getByRole('button',{name:'Memory',exact:true}).click();
    await settings.locator('[data-picker] .settings-pick').waitFor();
    await run();
    await page.keyboard.press('Escape');
    await field.waitFor();
  };
  /** How many starts this makes, when the last one is long ago. */
  const startsOf = async run => {
    const before = await page.evaluate(() => {
      window.runner.memoryStarts.clear();
      return window.runner.sampleMemory.starts;
    });
    await run();
    await page.waitForTimeout(500);
    return await page.evaluate(() => window.runner.sampleMemory.starts) - before;
  };
  await app.locator('#projects').waitFor();
  await open('Website');
  await field.focus();
  assert.equal(await startsOf(() => open('Backend')),0,'a look at a chat, where Circus puts the cursor into the field');
  const signs = {
    'a press into the field':() => field.click(),
    'a letter':() => page.keyboard.type('a'),
    'a text that another program inserts':() => page.keyboard.insertText('dictated'),
    'the first key of a shortcut of another program':() => page.keyboard.press('Control')
  };
  for (const [name,run] of Object.entries(signs)) assert.equal(await startsOf(run),1,name);
  assert.equal(await startsOf(async () => {
    for (const run of Object.values(signs)) await run();
  }),1,'one start for all signs of a minute');
  assert.equal(await startsOf(() => page.keyboard.press('Control+a')),0,'a shortcut of Circus');
  const leave = isAway => field.evaluate((_,isAway) => {
    window.top.document.hasFocus = () => !isAway;
    window.dispatchEvent(new Event('blur'));
    setTimeout(() => window.dispatchEvent(new Event('focus')),50);
  },isAway);
  assert.equal(await startsOf(() => leave(true)),1,'the way back from another program');
  assert.equal(await startsOf(() => leave(false)),0,'the way back from another page of Circus');

  await app.locator('#chatOptions').click();
  await card.getByText('It is on in Settings.').waitFor();
  await isEven(app);
  await choice('Off').click();
  await card.getByText('no message goes to the model').waitFor();
  await shot(page,'recall-chat');
  await page.keyboard.press('Escape');
  assert.equal(await startsOf(() => field.click()),0,'this chat has them off');
  await open('Website');
  assert.equal(await startsOf(() => field.click()),1,'another chat has its own choice');

  await inSettings(async () => {
    await power.uncheck();
    await settings.getByText('It is off.').waitFor();
    await settings.locator('.settings-pick').filter({hasText:'Jev'}).waitFor();
    await isEven(app);
    await shot(page,'recall-off');
  });
  assert.equal(await startsOf(() => field.click()),0,'all chats have them off');
  await app.locator('#chatOptions').click();
  await card.getByText('It is off in Settings.').waitFor();
  await choice('On').click();
  await page.keyboard.press('Escape');
  assert.equal(await startsOf(() => field.click()),1,'only this chat has them on');
}

/** A clown works for all projects, and its tab tells which of them are private. */
async function checkClown(page) {
  const {app,content,row,title} = partsOf(page),tree = app.locator('#projects');
  await putGuideAway(app);
  await tree.getByRole('button',{name:'New clown',exact:true}).click();
  await tree.locator('dialog #new-name').fill('Pip');
  await tree.locator('dialog #new-task').fill('Look after my notes');
  await tree.locator('dialog').getByRole('button',{name:'Create'}).click();
  await app.locator('#chat').getByText('Look after my notes').waitFor();
  await openView(app,'Memory');
  await row('Clowns').waitFor();
  assert.equal(await row('Product launch').count(),0,'a clown reads no project from the outside');
  await row('Clowns').click();
  await title('Clowns').waitFor();
  await content.getByText('The clowns in no project share these records').waitFor();
  await shot(page,'clowns');
}

/** The app: no records, a record of a chat that is gone, a core that is too old and one with a fault. */
async function checkApp(page) {
  const {app,tab,content,tree,title,row,lead} = partsOf(page);
  await openWithDisks(page,{disks:{'':createDisk('/home/ada/shop',{'readme.md':'# Shop'})},reply:'The shop runs.'});
  await openChat(page,{title:'Shop',session:'shop',folder:'/home/ada/shop'});
  await app.locator('#chat .reply').first().waitFor();
  const tell = (...facts) => page.evaluate(facts => tellMemory(...facts),facts);
  // The stand-in is not there yet when the page asks for the first time.
  await tell({catalogs:[],records:[]});
  await openView(app,'Memory');
  await row('Global').waitFor();
  assert.deepEqual(await tree.locator('bdi').allTextContents(),['Recent changes','Global']);
  await shot(page,'empty');
  await row('Recent changes').click();
  await content.getByText('No agent stored anything yet').waitFor();

  const by = {agent:'pi',session:'gone'},time = new Date().toISOString();
  const now = {catalog:'k1',name:'Jokes',summary:'The user likes short jokes',kind:'fact',date:'2026-12-30',text:'',is_deleted:false};
  const lost = {...now,catalog:'k2',name:'Old joke'};
  const step = {number:1,version:7,time,what:'added',by,now,before:null,place:{project:'global',catalog:'Humor'}};
  await tell({catalogs:[{id:'k1',project:'global',name:'Humor',description:'What makes the user laugh'}],records:[{id:'r1',number:1,version:7,from:by,added:time,project:'global',...now}]},
    [{...step,number:2,version:9,what:'deleted',now:{...lost,is_deleted:true},before:lost,place:{project:'global',catalog:'Puns'}},step]);
  await lead('Old joke').filter({hasText:'Deleted in Global / Puns by a closed chat'}).click();
  await title('Old joke').waitFor();
  await row('Global').click();
  await lead('What makes the user laugh').waitFor();

  await tell({},[],404);
  await tab.getByText('has no memory yet. It shows here after its update').waitFor();
  await tell({},[],500);
  await tab.getByText('The memory did not come: A fault').waitFor();
  await shot(page,'failed');
  await page.evaluate(() => {window.memoryAnswer = undefined});
  await tab.getByRole('button',{name:'Try again'}).click();
  await tree.waitFor();
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH}),faults = [];
  try {
    for (const [check,address,width] of [[checkWide,PROTOTYPE,1900],[checkChanges,PROTOTYPE,1900],[checkNarrow,PROTOTYPE,1100],[checkGlobal,PROTOTYPE,1900],[checkRecall,PROTOTYPE,1900],[checkRules,PROTOTYPE,1900],[checkSwitch,PROTOTYPE,1900],[checkClown,PROTOTYPE,1900],[checkApp,undefined,1900]]) {
      const page = await browser.newPage({viewport:{width,height:1000},reducedMotion:'reduce'});
      page.setDefaultTimeout(10000);
      page.on('pageerror',error => errors.push(error.stack ?? error.message));
      if (address) await page.goto(address);
      try {
        await check(page);
      } catch (error) {
        if (shots) await page.screenshot({path:`${shots}/memory-failed-${check.name}.png`});
        // The other parts are independent, and each of them can show a fault of its own.
        faults.push(`${check.name}: ${error.stack}`);
      }
      await page.close();
    }
    assert.deepEqual([...faults,...errors],[]);
    console.log('The tab shows the memory and its history, and the user takes a change back.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
