// The menu closes a chat or a project into the archive of its place. From there it comes back or goes for good.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {projectRow,chooseIn} = require('./lib/projects.cjs');
const {openNative,reloadNative} = require('./lib/native.cjs');
const {followOperations,checkAllOperations} = require('./lib/operations.cjs');

const errors = [];
async function open(browser, native) {
  const page = await browser.newPage({viewport:{width:1280,height:900}});
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.stack ?? error.message));
  if (native) await openNative(page);
  else await page.goto(pathToFileURL('prototype.html').href+'#projects');
  const app = appOf(page),tree = app.locator('#projects');
  await tree.waitFor();
  await followOperations(page);
  const row = name => tree.locator('.row').filter({has:page.locator('.name',{hasText:new RegExp('^'+name+'$')})});
  const trash = async name => {
    await row(name).hover();
    // The button of a folded chat with helpers is beside its row.
    await tree.getByTitle(new RegExp(`^Delete ${name}$`)).click();
  };
  // Archive is only in the menu, and an archived row has the trash.
  const press = (name,action) => action === 'park' ? chooseIn(row(name),'Archive') : trash(name);
  const archive = project => tree.getByTitle('Show or hide archived chats'+(project ? ' in '+project : ''),{exact:true});
  const isGone = async name => {
    await row(name).waitFor({state:'detached'});
    return true;
  };
  return {page,app,tree,row,press,archive,isGone,question:tree.locator('.confirm')};
}
const shot = (page,name) => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/archive-${name}.png`});

async function closeAndRestore({page,tree,row,press,archive,isGone,question}) {
  // Only a chat that rests has ×. The helpers of Backend work, Release notes works itself, and a project has only its menu.
  const cross = name => tree.getByTitle(new RegExp(`^(Archive|Delete) ${name}`));
  for (const name of ['Backend','Release notes','Development']) {
    await row(name).hover();
    assert.equal(await cross(name).count(),0,name);
  }
  // The helpers of Backend work, so it asks first. Its archive stands at the end of its project.
  await press('Backend','park');
  await question.getByRole('button',{name:'Stop and archive'}).click();
  assert.ok(await isGone('Backend'));
  await archive('Development').click();
  await row('Backend').waitFor();
  assert.deepEqual(await projectRow(tree,'Development').locator('../..').locator('.name').allTextContents(),
    ['Development','Website','Release notes','Archive','Backend']);
  // A chat of the top level goes to the archive of the top level. It has no work in progress, so one press on × is enough.
  await row('Tax return').hover();
  await shot(page,'cross');
  await cross('Tax return').click();
  assert.equal(await question.count(),0);
  await archive().click();
  await row('Tax return').waitFor();
  assert.equal(await tree.locator('#list > .entry').last().locator('.name').allTextContents().then(names => names.join()),'Archive,Tax return');
  await shot(page,'open');
  await row('Backend').locator('.primary').click();
  await archive('Development').waitFor({state:'detached'});
  assert.match(await row('Backend').getAttribute('class'),/current/);
}

async function deleteChats({page,app,tree,row,press,archive,isGone,question}) {
  await press('Tax return','delete');
  await question.waitFor();
  await shot(page,'delete');
  await question.getByRole('button',{name:'Cancel'}).click();
  assert.equal(await question.count(),0);
  assert.equal(await row('Tax return').count(),1);
  await press('Tax return','delete');
  // A press on the text of the choice does not close the question.
  await question.getByText('Don’t ask again').click();
  assert.ok(await question.locator('input').isChecked());
  await question.getByRole('button',{name:'Delete'}).click();
  assert.ok(await isGone('Tax return'));
  assert.equal(await archive().count(),0);

  // The answer holds for the next chat, also for one that is open in the window. Its archive opens as it was left.
  await press('Backend','park');
  await press('Backend','delete');
  assert.ok(await isGone('Backend'));

  // The settings turn the question on again. The question about work in progress has no switch.
  await app.locator('#foot button[title^="Settings"]').click();
  const settings = app.locator('#settings');
  await app.locator('#sections button',{hasText:'Questions'}).click();
  assert.equal(await settings.locator('[data-question=archive]').count(),0);
  assert.equal(await settings.locator('[data-question=delete]').isChecked(),false);
  await shot(page,'settings');
  await settings.locator('[data-question=delete]').check();
  await page.keyboard.press('Escape');
  await press('Website','park');
  await press('Website','delete');
  await question.waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await row('Website').count(),1);

  // Work in progress always asks, also when the user turned the question of Delete off.
  await app.locator('#foot button[title^="Settings"]').click();
  await app.locator('#sections button',{hasText:'Questions'}).click();
  await settings.locator('[data-question=delete]').uncheck();
  await page.keyboard.press('Escape');
  await chooseIn(row('Release notes'),'Delete');
  await question.getByText('is still working').waitFor();
  assert.equal(await question.locator('input').count(),0);
  await question.getByRole('button',{name:'Cancel'}).click();
  await press('Release notes','park');
  await question.getByText('is still working').waitFor();
  assert.equal(await question.locator('input').count(),0,'nobody can turn this question off');
  await shot(page,'busy');
  await question.getByRole('button',{name:'Stop and archive'}).click();
  await row('Release notes').locator('[data-action=delete]').waitFor({state:'attached'});
  assert.match(await row('Release notes').getAttribute('class'),/asleep/);
}

// A chat cannot close while its agent starts. An open menu does not change, so it opens again.
async function hasStarted(page, row) {
  const archive = appOf(page).locator('.sidebar-menu.show').getByRole('menuitem',{name:'Archive',exact:true});
  for (let isOff = true; isOff;) {
    await row.click({button:'right'});
    isOff = await archive.isDisabled();
    await page.keyboard.press('Escape');
    if (isOff) await page.waitForTimeout(100);
  }
}

// The first chat of the window holds the sidebar. It goes like any other, and the rest stays after a reload.
async function deleteFirst(browser) {
  const view = await open(browser,true),{page,app,row,press,archive,isGone,question} = view;
  const first = 'Session \\d+';
  await app.locator('#input').fill('Name three rivers');
  await app.locator('#input').press('Enter');
  await hasStarted(view.page,row(first));
  await press(first,'park');
  await question.or(archive()).first().waitFor();
  if (await question.count()) await question.getByRole('button',{name:'Stop and archive'}).click();
  await archive().click();
  await press(first,'delete');
  await question.getByText('Don’t ask again').click();
  await question.getByRole('button',{name:'Delete'}).click();
  assert.ok(await isGone(first));
  await press('Budget','park');
  await question.getByRole('button',{name:'Stop and archive'}).click();
  await archive('Product launch').click();
  await reloadNative(page);
  await row('Budget').waitFor();
  assert.equal(await row(first).count(),0);
  await press('Budget','delete');
  assert.ok(await isGone('Budget'));
  // Its place has an empty chat after the start.
  await app.locator('.sidebar-head').getByTitle('New chat',{exact:true}).click();
  await row('New chat').waitFor();
  assert.equal(await app.locator('#chat').getByText('Name three rivers').count(),0);
  assert.equal(await app.locator('#input').inputValue(),'');
}

// A new chat with a text or a file keeps its row. An empty one goes out of sight, and the next new chat takes its place.
async function newChats({page,app,tree,row,isGone,question}) {
  const input = app.locator('#input'),visit = name => row(name).locator('.primary').click();
  const create = () => app.locator('.sidebar-head').getByTitle('New chat',{exact:true}).click();
  const cross = name => tree.getByTitle('Delete '+name,{exact:true});
  await create();
  await row('New chat').waitFor();
  assert.equal(await cross('New chat').count(),0,'an empty chat has nothing to delete');
  await visit('Website');
  assert.ok(await isGone('New chat'));

  await create();
  await input.fill('Plan the trip');
  await create();
  await row('New chat 2').waitFor();
  assert.equal(await input.inputValue(),'','a new chat is empty');
  await app.locator('#composer').evaluate(async target => {
    const data = new DataTransfer();
    data.items.add(new File([await new Promise(done => Object.assign(document.createElement('canvas'),{width:40,height:40}).toBlob(done))],'plan.png',{type:'image/png'}));
    target.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:data}));
  });
  await app.locator('#shelf .thumbnail').waitFor();
  await cross('New chat 2').waitFor({state:'attached'});
  await visit('Website');
  await shot(page,'new-chats');
  await visit('New chat');
  assert.equal(await input.inputValue(),'Plan the trip');
  await visit('New chat 2');
  await app.locator('#shelf .thumbnail').waitFor();

  // × asks, because nothing brings a draft back.
  await row('New chat 2').hover();
  await cross('New chat 2').click();
  await question.getByRole('button',{name:'Cancel'}).click();
  await row('New chat 2').hover();
  await cross('New chat 2').click();
  await question.getByRole('button',{name:'Delete'}).click();
  assert.ok(await isGone('New chat 2'));
  await visit('New chat');
  await input.fill('');
  await cross('New chat').waitFor({state:'detached'});
  await visit('Website');
  assert.ok(await isGone('New chat'));

  // The first chat of the window holds the sidebar. It goes like the others, and a text that stays is there after a reload.
  await create();
  await input.fill('Order the tiles');
  await visit('Website');
  await reloadNative(page);
  await row('New chat').waitFor();
  await visit('New chat');
  assert.equal(await input.inputValue(),'Order the tiles');
  await row('New chat').hover();
  await cross('New chat').click();
  await question.getByRole('button',{name:'Delete'}).click();
  assert.ok(await isGone('New chat'));
  await create();
  await row('New chat').waitFor();
  assert.equal(await input.inputValue(),'');
}

// A project closes with its chats and comes back as it was.
async function closeProject({page,app,tree,row,press,archive,isGone,question}) {
  const current = () => tree.locator('.row.current .name').innerText();
  await row('Product name').locator('.primary').click();
  await press('Competitor research','park');
  if (await question.count()) await question.getByRole('button',{name:'Stop and archive'}).click();
  await archive('Marketing').waitFor();
  await press('Marketing','park');
  assert.ok(await isGone('Marketing'));
  assert.notEqual(await current(),'Product name','a chat that is still open takes the place');
  await tree.locator('#notice').getByText('Archived Marketing and 1 chat').waitFor();
  await tree.locator('#notice').getByRole('button',{name:'Undo'}).click();
  await row('Product name').waitFor();
  assert.equal(await current(),'Product name');

  // In the archive it is one row, and a press brings it back. What it had in its own archive stays there.
  await press('Marketing','park');
  await archive('Product launch').click();
  assert.equal(await row('Marketing').locator('.icon-button').count(),1);
  assert.equal(await row('Marketing').locator('[aria-expanded]').count(),0);
  await shot(page,'project');
  await tree.getByTitle('Restore Marketing with 1 chat').click();
  await row('Product name').waitFor();
  await archive('Marketing').waitFor();
  assert.equal(await row('Competitor research').count(),0);

  // Work in progress asks first, and the trash always does.
  await press('Development','park');
  await question.getByText('of Development').waitFor();
  await question.getByRole('button',{name:'Cancel'}).click();
  assert.equal(await row('Website').count(),1);
  await press('Marketing','park');
  await press('Marketing','delete');
  await question.getByText('Delete Marketing with 2 chats').waitFor();
  await question.getByRole('button',{name:'Delete'}).click();
  assert.ok(await isGone('Marketing'));

  // The menu deletes a project that is open, with its work.
  await row('Development').click({button:'right'});
  await app.locator('.sidebar-menu.show').getByRole('menuitem',{name:'Delete'}).click();
  await question.getByText('have work in progress').waitFor();
  await shot(page,'delete-project');
  await question.getByRole('button',{name:'Delete'}).click();
  assert.ok(await isGone('Development'));
  assert.equal(await archive('Product launch').count(),0);
}

// The trash of an archive deletes all in it at once. It asks also when the question about one chat is off.
async function emptyArchives({page,tree,row,press,archive,isGone,question}) {
  const empty = async project => {
    await archive(project).hover();
    await tree.getByTitle('Empty the archive'+(project ? ' of '+project : ''),{exact:true}).click();
  };
  await press('Website','park');
  if (await question.count()) await question.getByRole('button',{name:'Stop and archive'}).click();
  await press('Tax return','park');
  await press('Morning photo walk','park');
  await press('Renovation','park');
  if (await question.count()) await question.getByRole('button',{name:'Stop and archive'}).click();
  assert.ok(await isGone('Renovation'));
  await archive().hover();
  await shot(page,'trash');
  await empty();
  await question.getByText(/Delete 1 project and \d+ chats\?/).waitFor();
  await shot(page,'empty');
  await page.keyboard.press('Escape');
  assert.equal(await archive().count(),1);
  // An open archive goes with its rows, and the archive inside a project stays.
  await archive().click();
  await row('Tax return').waitFor();
  await empty();
  await question.getByRole('button',{name:'Delete'}).click();
  for (const name of ['Tax return','Morning photo walk','Renovation']) assert.ok(await isGone(name));
  assert.equal(await archive().count(),0);
  assert.equal(await archive('Development').count(),1);
  // The keyboard reaches the trash of the row.
  await archive('Development').focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await question.getByText('Delete 1 chat?').waitFor();
  await question.getByText('Don’t ask again').click();
  await question.getByRole('button',{name:'Delete'}).click();
  await archive('Development').waitFor({state:'detached'});
  await press('Release notes','park');
  if (await question.count()) await question.getByRole('button',{name:'Stop and archive'}).click();
  await empty('Development');
  await archive('Development').waitFor({state:'detached'});
  assert.equal(await question.count(),0);
  assert.equal(await row('Release notes').count(),0);
}

// Without the archive the menu has only Delete.
async function keepClosed({page,app}, isOn) {
  await page.keyboard.press('Control+,');
  await app.locator('#sections button',{hasText:'Archive'}).click();
  const field = app.locator('#settings').getByRole('radio',{name:'Keep closed chats and projects'});
  assert.equal(await field.isChecked(),!isOn);
  await app.locator('#settings').getByRole('radio',{name:isOn ? 'Keep closed chats and projects' : 'Delete them at once'}).check();
  await shot(page,'setting');
  await page.keyboard.press('Escape');
}

// The row of a closed chat goes at once, but its agent can take long to stop. Its project does not wait for that.
async function deleteWhileAgentStops(browser) {
  const view = await open(browser,true),{page,app,tree,row,isGone,question} = view;
  await keepClosed(view,false);
  const remove = async name => {
    await chooseIn(row(name),'Delete');
    await question.getByRole('button',{name:'Delete'}).click();
    assert.ok(await isGone(name));
  };
  await remove('Competitor research');
  const closeLast = async () => {
    await row('Product name').locator('.primary').click();
    await row('Product name').and(tree.locator('.current')).waitFor();
    await app.locator('body').evaluate(() => {
      window.demo.sleep = () => new Promise((resolve,reject) => Object.assign(top,{endStop:resolve,failStop:reject}));
    });
    await remove('Product name');
    await tree.getByText('Empty project').waitFor();
  };
  const deleteProject = async () => {
    await row('Marketing').click({button:'right'});
    await app.locator('.sidebar-menu.show').getByRole('menuitem',{name:'Delete'}).click();
    // The chat is out of sight, so the question does not count it.
    await question.getByText(/^Delete Marketing\?/).waitFor();
    await question.getByRole('button',{name:'Delete'}).click();
    assert.ok(await isGone('Marketing'));
  };
  // An agent that does not stop must be in sight, so its chat comes back with the project.
  await closeLast();
  await deleteProject();
  await page.evaluate(() => failStop(new Error('It does not stop')));
  await row('Marketing').waitFor();
  await row('Product name').waitFor();

  await closeLast();
  await deleteProject();
  await page.evaluate(() => endStop());
  await reloadNative(page);
  await row('Budget').waitFor();
  assert.equal(await row('Marketing').count(),0);
  assert.equal(await row('Product name').count(),0);
}

// Without the archive the menu has only Delete, and what goes stays away after a restart of the window.
async function closeWithoutArchive(browser) {
  const view = await open(browser,true),{page,app,tree,row,press,archive,isGone,question} = view;
  await press('Tax return','park');
  await archive().waitFor();
  const hasFocus = () => tree.evaluate(mount => !!mount.shadowRoot.activeElement?.closest('.row'));
  await keepClosed(view,false);
  // What was archived before stays.
  assert.equal(await archive().count(),1);
  const menu = app.locator('.sidebar-menu.show');
  for (const name of ['Morning photo walk','Marketing']) {
    await row(name).click({button:'right'});
    await menu.getByRole('menuitem',{name:'Delete',exact:true}).waitFor();
    assert.equal(await menu.getByRole('menuitem',{name:'Archive',exact:true}).count(),0,name);
    await page.keyboard.press('Escape');
  }
  const remove = async name => {
    await chooseIn(row(name),'Delete');
    await question.getByRole('button',{name:'Delete'}).click();
    assert.ok(await isGone(name));
  };
  // × deletes now, and it asks as the menu does.
  await row('Morning photo walk').hover();
  await tree.getByTitle('Delete Morning photo walk',{exact:true}).click();
  await question.getByText('Don’t ask again').waitFor();
  await question.getByRole('button',{name:'Cancel'}).click();
  await remove('Morning photo walk');
  assert.ok(await hasFocus(),'the next row keeps the focus after the agent stopped');
  await archive().click();
  await row('Tax return').waitFor();
  assert.equal(await row('Morning photo walk').count(),0);
  await reloadNative(page);
  await row('Website').waitFor();
  assert.equal(await row('Morning photo walk').count(),0);

  // Work in progress is named, also that of the helpers. They go with their owner, and no archive or Undo is left.
  await chooseIn(row('Backend'),'Delete');
  await question.getByText('work in progress').waitFor();
  await question.getByRole('button',{name:'Cancel'}).click();
  assert.equal(await row('Backend').count(),1);
  await remove('Backend');
  assert.equal(await tree.locator('#notice').isVisible(),false);
  assert.equal(await archive('Development').count(),0);

  // A project goes with its chats, also with those in an archive of its own.
  await remove('Marketing');
  assert.ok(await hasFocus(),'the next row keeps the focus after the agents stopped');
  assert.equal(await archive('Product launch').count(),0);
  await keepClosed(view,true);
  await press('Website','park');
  await archive('Development').waitFor();
  await keepClosed(view,false);
  await chooseIn(row('Development'),'Delete');
  await question.getByText(/Delete .+ with \d+ chats?/).waitFor();
  await question.getByRole('button',{name:'Delete'}).click();
  assert.ok(await isGone('Development'));
  assert.equal(await archive('Product launch').count(),0);
}

// A closed project stays closed after a restart. The first chat holds the sidebar, also when its project goes.
async function deleteProjectOfFirst(browser) {
  const view = await open(browser,true),{page,app,tree,row,press,archive,isGone,question} = view;
  const first = 'Session \\d+';
  await app.locator('#input').fill('Name three rivers');
  await app.locator('#input').press('Enter');
  await hasStarted(view.page,row(first));
  await row(first).locator('.primary').dragTo(row('Renovation').locator('.primary'));
  await tree.locator('#notice').getByText('to Renovation').waitFor();
  await press('Renovation','park');
  await question.or(archive()).first().waitFor();
  if (await question.count()) await question.getByRole('button',{name:'Stop and archive'}).click();
  assert.ok(await isGone('Renovation'));
  await archive().click();
  await reloadNative(page);
  await row('Renovation').waitFor();
  assert.equal(await row(first).count(),0);
  await press('Renovation','delete');
  await question.getByRole('button',{name:'Delete'}).click();
  assert.ok(await isGone('Renovation'));
  await reloadNative(page);
  await row('Budget').waitFor();
  assert.equal(await row('Renovation').count(),0);
  assert.equal(await row(first).count(),0);
}

(async () => {
  const browser = await chromium.launch();
  try {
    const view = await open(browser);
    await closeAndRestore(view);
    await deleteChats(view);
    await deleteFirst(browser);
    await newChats(await open(browser,true));
    await closeProject(await open(browser));
    await deleteProjectOfFirst(browser);
    await emptyArchives(await open(browser));
    await closeWithoutArchive(browser);
    await deleteWhileAgentStops(browser);
    await checkAllOperations(browser);
    assert.deepEqual(errors,[]);
    console.log('A chat and a project close into the archive of their place, come back from it and go for good.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
