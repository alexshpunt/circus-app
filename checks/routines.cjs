// The routines of a clown: the tab with its two views, the page of a routine, the rows in the chat and the runs in the sidebar.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');

const errors = [];
async function shot(page, name) {
  if (!process.env.SHOTS) return;
  const paint = theme => Promise.all([page,appOf(page)].map(place => place.locator('html').first().evaluate((root,theme) => {root.dataset.theme = theme},theme)));
  for (const [look,theme] of [['dark','ink'],['light','paper']]) {
    await paint(theme);
    await page.waitForTimeout(500);
    await page.screenshot({path:`${process.env.SHOTS}/routines-${name}-${look}.png`});
  }
}
async function check(page) {
  const app = appOf(page),tree = app.locator('#projects'),clowns = tree.locator('#clowns'),dialog = tree.locator('dialog'),menu = app.locator('.sidebar-menu.show');
  const rowNamed = name => clowns.locator('.row').filter({has:page.locator('.name').getByText(name,{exact:true})});
  await tree.waitFor();
  // The guide would take the room of the runs below the clown.
  await rowNamed('Ringmaster').click({button:'right'});
  await menu.getByRole('menuitem',{name:'Archive',exact:true}).click();
  await clowns.waitFor({state:'hidden'});
  await tree.getByRole('button',{name:'New clown',exact:true}).click();
  await dialog.locator('#new-name').fill('Pip');
  await dialog.locator('#new-task').fill('Look after my shop');
  await dialog.getByRole('button',{name:'Create'}).click();
  await rowNamed('Pip').waitFor();

  // The menu of the clown opens the tab at the timeline.
  const inMenu = async name => {
    await rowNamed('Pip').click({button:'right'});
    await menu.getByRole('menuitem',{name,exact:true}).click();
  };
  await inMenu('Routines');
  const list = app.locator('.clown-list'),one = app.locator('.routine-page'),named = name => list.locator('[data-routine]').filter({hasText:name});
  const view = name => app.getByRole('tab',{name,exact:true}),chat = app.locator('#chat'),results = chat.locator('.answer-entry .hc');
  await list.locator('.day-now').waitFor();
  await list.getByText('Morning digest').first().waitFor();
  assert.ok(await list.locator('.is-important').count(),'an important result has its word');
  assert.equal(await list.locator('.day-next').filter({hasText:'Old newsletter'}).count(),0,'a paused routine has no next start');
  const quiet = list.locator('.day-row').filter({hasText:'2 runs'});
  if (await quiet.count()) {
    await quiet.click();
    assert.equal(await quiet.count(),0,'a press shows each run');
  }
  await shot(page,'timeline');

  // The other view has all routines, also those that do not start by themselves.
  await list.locator('.day-rest').click();
  await named('Old newsletter').waitFor();
  assert.equal(await view('All routines').getAttribute('aria-selected'),'true');
  assert.equal(await named('Remind me of the passport').locator('input').count(),0,'nothing starts it again');
  const box = named('Old newsletter').locator('input');
  assert.equal(await box.isChecked(),false);
  await box.check();
  await named('Old newsletter').locator('small').waitFor({state:'detached'});
  assert.equal(await box.isChecked(),true);
  await shot(page,'all');

  // The page tells what the clown changed, and Undo takes it back.
  const open = async name => {
    await named(name).locator('.routine-head').click();
    await one.locator('.page-top').getByText(name,{exact:true}).waitFor();
  };
  await open('Watch the shop');
  assert.match(await one.locator('.page-changed').innerText(),/ Pip changed when it starts\./);
  assert.match(await one.locator('.page-facts').innerText(),/Every hour/);
  await shot(page,'page');
  await one.getByRole('button',{name:'Undo',exact:true}).click();
  await one.getByText('Every 30 minutes').waitFor();
  assert.equal(await one.locator('.page-changed').innerText(),'');
  // An important result lights up the clown when the user looks at another chat.
  await one.getByRole('button',{name:'Run now'}).click();
  await one.getByText('Running now').or(one.getByText('Starting…')).first().waitFor();
  assert.equal(await one.getByRole('button',{name:'Run now'}).isDisabled(),true);
  await tree.locator('#list .row.topic .primary').first().click();
  await rowNamed('Pip').and(tree.locator('.unread')).waitFor();
  await rowNamed('Pip').locator('.primary').click();
  await rowNamed('Pip').and(tree.locator('.unread')).waitFor({state:'detached'});

  // The result is a row in the chat that starts no turn.
  const result = name => results.filter({hasText:name}).last();
  await result('Watch the shop').waitFor();
  assert.equal(await result('Watch the shop').locator('.word').innerText(),'important');
  await shot(page,'result');
  await result('Watch the shop').locator('summary').hover();
  await result('Watch the shop').locator('[data-routine]').click();
  await one.waitFor();
  assert.equal(await result('Watch the shop').getAttribute('open'),null,'the buttons do not unfold the row');
  await page.keyboard.press('Escape');
  await list.waitFor();
  assert.ok(await named('Watch the shop').locator('.routine-head').evaluate(head => head === document.activeElement),'the focus goes back to the routine');

  // A run that waits for the user has a row below the clown.
  await open('Pay the invoices');
  await one.getByRole('button',{name:'Run now'}).click();
  await one.locator('.page-state').getByText('Needs you').waitFor();
  assert.equal(await one.getByRole('button',{name:'Run now'}).isDisabled(),true);
  await rowNamed('Pip').locator('.fold').click();
  await rowNamed('Pay the invoices').and(tree.locator('.s-needs')).waitFor();
  assert.equal(await rowNamed('Watch the shop').count(),0,'a finished run has no row');
  await shot(page,'waiting');

  // The third failure pauses the routine, and the clown needs the user.
  await view('All routines').click();
  await open('Check the backups');
  await one.getByRole('button',{name:'Run now'}).click();
  await one.getByText('Paused after 3 failures').waitFor();
  await rowNamed('Pip').and(tree.locator('.s-needs')).waitFor();
  await shot(page,'paused');
  await one.getByLabel('Start Check the backups by itself').check();
  await rowNamed('Pip').and(tree.locator('.s-needs')).waitFor({state:'detached'});

  // Delete asks first, because nothing brings the routine back.
  await one.getByRole('button',{name:'Delete',exact:true}).click();
  await page.keyboard.press('Escape');
  await one.getByRole('button',{name:'Run now'}).waitFor();
  await one.getByRole('button',{name:'Delete',exact:true}).click();
  await shot(page,'delete');
  await one.getByRole('button',{name:'Delete',exact:true}).click();
  await list.waitFor();
  assert.equal(await named('Check the backups').count(),0);

  // A past run opens its chat, which names the clown.
  await open('Morning digest');
  await one.locator('.clown-run').first().click();
  await app.locator('#ownerButton').getByText('Routine of Pip').waitFor();
  await app.locator('#ownerButton').click();
  await inMenu('Archive');
  assert.match(await tree.locator('.confirm').innerText(),/routines do not start until you restore it/);
}
(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({viewport:{width:1360,height:860}});
    page.setDefaultTimeout(8000);
    page.on('pageerror',error => errors.push(error.stack ?? error.message));
    await page.goto(pathToFileURL('prototype.html').href+'#projects');
    try {
      await check(page);
    } catch (error) {
      await shot(page,'failed');
      throw error;
    }
    assert.deepEqual(errors,[]);
    console.log('The user sees the routines of a clown, starts and stops them, and finds their results.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error,errors.join('\n'));
  process.exitCode = 1;
});
