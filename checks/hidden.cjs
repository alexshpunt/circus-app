// A project or a chat that the user hides goes to the block at the bottom edge and comes back to the same place.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative,reloadNative} = require('./lib/native.cjs');
const {followOperations,checkOperations,checkAllOperations} = require('./lib/operations.cjs');

const errors = [];
async function open(browser, native) {
  const page = await browser.newPage({viewport:{width:1280,height:1000}});
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.stack ?? error.message));
  if (native) await openNative(page);
  else await page.goto(pathToFileURL('prototype.html').href+'#projects');
  const app = appOf(page),tree = app.locator('#projects'),list = tree.locator('#list'),shelf = tree.locator('#shelf');
  await tree.waitFor();
  await followOperations(page);
  const named = (place,name) => place.locator('.row').filter({has:page.locator('.name',{hasText:new RegExp('^'+name+'$')})});
  const seen = name => named(list,name),away = name => named(shelf,name);
  const menu = app.locator('.sidebar-menu.show');
  const choose = async (row,name) => {
    await row.click({button:'right'});
    await menu.getByRole('menuitem',{name,exact:true}).click();
  };
  const names = place => place.locator('.row .name').allTextContents();
  return {page,app,tree,list,shelf,seen,away,menu,names,
    hide:name => choose(seen(name),'Hide'),
    choose,
    async show(name) {
      await away(name).hover();
      await away(name).locator('[data-action=show]').click();
    },
    unfold:() => away('Hidden').locator('.primary').click(),
    noNotice:async () => assert.equal(await tree.locator('#notice').isVisible(),false,'Hide and Show need no notice')};
}
// A menu takes a moment to settle.
async function shot(page, name) {
  if (!process.env.SHOTS) return;
  await page.waitForTimeout(500);
  await page.screenshot({path:`${process.env.SHOTS}/hidden-${name}.png`});
}

// The block keeps to the bottom, right above Settings, takes at most half of the sidebar, and its cards end in one line with its header.
async function pinned({tree}, text) {
  const now = await tree.locator('nav').evaluate(nav => {
    const box = query => nav.querySelector(query).getBoundingClientRect();
    const own = nav.getBoundingClientRect(),row = box('#shelf > .entry > .row'),card = nav.querySelector('#shelf .children > .entry')?.getBoundingClientRect();
    return {below:box('#foot').top-box('#shelf').bottom,right:card ? row.right-card.right : 0,part:box('#shelf').height/own.height,
      overlap:box('#list').bottom-box('#shelf').top,header:row.top-box('#shelf').top};
  });
  assert.ok(Math.abs(now.below) < 1 && now.overlap < 1 && Math.abs(now.right) < 1 && now.part < .51 && now.header < 12,text+': '+JSON.stringify(now));
}

async function hideAndShow(view) {
  const {page,list,shelf,seen,away,names,hide,show,choose,unfold,noNotice} = view;
  assert.equal(await shelf.isVisible(),false,'nothing is hidden');
  // The empty new chat goes when another chat opens, so it is not on the screen here.
  await seen('Backend').locator('.primary').click();
  await seen('New chat').waitFor({state:'detached'});
  const before = await names(list);
  await hide('Tax return');
  await away('Hidden').waitFor();
  assert.equal(await seen('Tax return').count(),0);
  await noNotice();
  await pinned(view,'folded');
  await unfold();
  assert.deepEqual(await names(shelf),['Hidden','Tax return']);

  // The project of a hidden chat stands in the block too, on a row of its own.
  await hide('Website');
  assert.deepEqual(await names(shelf),['Hidden','Product launch','Development','Website','Tax return']);
  assert.ok(await seen('Development').isVisible());
  await pinned(view,'open');
  await page.mouse.move(700,300);
  await shot(page,'open');

  // A press opens the chat, and it stays hidden.
  await away('Website').locator('.primary').click();
  await away('Website').and(page.locator('.current')).waitFor();
  assert.equal(await seen('Website').count(),0);

  // Each row has the eye and no other button.
  for (const name of ['Product launch','Development','Website','Tax return']) {
    await away(name).hover();
    assert.deepEqual(await away(name).locator('.icon-button').evaluateAll(all => all.map(el => el.dataset.action)),['show'],name);
  }
  await show('Website');
  await choose(away('Tax return'),'Show');
  await noNotice();
  assert.equal(await shelf.isVisible(),false);
  assert.deepEqual(await names(list),before,'each row is back in its place');
}

async function openRenovation({seen}) {
  for (const name of ['Renovation','Kitchen']) {
    if (await seen(name).locator('.primary').getAttribute('aria-expanded') === 'false') await seen(name).locator('.primary').click();
  }
}
async function hideProject(view) {
  const {page,list,shelf,seen,away,names,hide,show,choose} = view;
  await openRenovation(view);
  const before = await names(list);
  await hide('Renovation');
  assert.equal(await seen('Lighting').count(),0);
  assert.deepEqual(await names(shelf),['Hidden','Renovation','Kitchen','Choose a countertop','Lighting','Bathroom tiles']);
  for (const name of ['Renovation','Kitchen','Lighting']) {
    await away(name).hover();
    assert.deepEqual(await away(name).locator('.icon-button').evaluateAll(all => all.map(el => el.dataset.action)),['show'],name);
  }
  await shot(page,'project');
  // One chat comes back alone, and the rest of the project stays hidden.
  await show('Lighting');
  assert.deepEqual(await names(shelf),['Hidden','Renovation','Kitchen','Choose a countertop','Bathroom tiles']);
  assert.ok(await seen('Lighting').isVisible());
  assert.equal(await seen('Bathroom tiles').count(),0);
  await shot(page,'one-back');
  // The row of the project around brings back all in it.
  await show('Renovation');
  assert.equal(await shelf.isVisible(),false);
  assert.deepEqual(await names(list),before);
  // A project comes back out of a hidden one.
  await hide('Renovation');
  await choose(away('Kitchen'),'Show');
  assert.ok(await seen('Lighting').isVisible() && await seen('Choose a countertop').isVisible());
  assert.deepEqual(await names(shelf),['Hidden','Renovation','Bathroom tiles']);
  await show('Renovation');
  // A project brings back also what was hidden in it before.
  await hide('Lighting');
  await hide('Renovation');
  await show('Renovation');
  assert.equal(await shelf.isVisible(),false);
  assert.deepEqual(await names(list),before);
  await emptyProject(view);
}
// The words in a project tell apart what is empty and what only looks so.
async function emptyProject({page,tree,list,shelf,seen,away,hide,show}) {
  await tree.getByTitle('New project',{exact:true}).click();
  await tree.locator('#new-name').fill('Garden');
  await page.keyboard.press('Enter');
  await seen('Garden').waitFor();
  await hide('Garden');
  if (await away('Garden').locator('.primary').getAttribute('aria-expanded') === 'false') await away('Garden').locator('.primary').click();
  await shelf.getByText('Empty project').waitFor();
  await show('Garden');
  await list.getByText('Empty project').waitFor();
  await hide('Choose a countertop');
  await hide('Lighting');
  await list.getByText('All in this project is hidden').waitFor();
}

async function active(view) {
  const {page,app,list,shelf,seen,away,menu,names,hide} = view;
  const refuse = async (name,reason) => {
    await seen(name).click({button:'right'});
    const item = menu.getByRole('menuitem',{name:/^Hide/});
    assert.ok(await item.isDisabled(),name);
    assert.match(await item.textContent(),new RegExp(reason),name);
    await shot(page,'off-'+name.toLowerCase().replaceAll(' ','-'));
    await page.keyboard.press('Escape');
  };
  await refuse('Release notes','Works now');
  await refuse('Budget','Waits for you');
  await refuse('Backend','Has helpers');
  await refuse('Development','Has active agents');
  await refuse('Product launch','Has active agents');

  // A message wakes the agent of a hidden chat. The chat comes back, and its project stays hidden.
  await openRenovation(view);
  const before = await names(list);
  await hide('Renovation');
  await away('Bathroom tiles').locator('.primary').click();
  await away('Bathroom tiles').and(page.locator('.current')).waitFor();
  const input = app.locator('#input:visible,.ProseMirror:visible').first();
  await input.fill('And for 9 square meters?');
  await input.press('Enter');
  await seen('Bathroom tiles').waitFor();
  assert.deepEqual(await names(shelf),['Hidden','Renovation','Kitchen','Choose a countertop','Lighting']);
  await app.getByText('Bathroom tiles is active and back in place').first().waitFor();
  await shot(page,'active');
  await away('Renovation').hover();
  await away('Renovation').locator('[data-action=show]').click();
  assert.deepEqual((await names(list)).filter(name => name !== 'New chat'),before.filter(name => name !== 'New chat'));
}

// A chat goes to the archive while Hidden shows the projects around a row. A helper without its owner is a row of its own.
async function besideArchive(view) {
  const {page,tree,shelf,seen,away,names,hide,show,choose} = view;
  await hide('Website');
  await seen('Backend').locator('.primary').click();
  await seen('Backend').and(page.locator('.current')).waitFor();
  await choose(seen('Backend'),'Archive');
  const stop = tree.locator('.confirm').getByRole('button',{name:'Stop and archive'});
  if (await stop.isVisible()) await stop.click();
  await seen('Backend').waitFor({state:'detached'});
  assert.equal(await shelf.locator('.current').count(),0,'the next chat is one in sight');
  assert.deepEqual(await names(shelf),['Hidden','Product launch','Development','Website']);

  await tree.getByTitle('Show or hide archived chats in Development').click();
  await tree.getByTitle('Show 3 helpers of Backend').click();
  await seen('Provider docs').locator('.primary').click();
  await seen('Provider docs').and(page.locator('.current')).waitFor();
  await hide('Provider docs');
  assert.deepEqual(await names(shelf),['Hidden','Product launch','Development','Website','Provider docs']);
  await show('Provider docs');
  await seen('Provider docs').waitFor();
  assert.deepEqual(await names(shelf),['Hidden','Product launch','Development','Website']);
  // Its owner comes back from the archive and takes it along.
  await hide('Provider docs');
  await seen('Backend').locator('.primary').click();
  await seen('Backend').and(page.locator('.current')).waitFor();
  assert.deepEqual(await names(shelf),['Hidden','Product launch','Development','Website']);
}

async function dragOut(view) {
  const {page,tree,list,shelf,seen,away,names,hide} = view,notice = tree.locator('#notice');
  const before = await names(list);
  await hide('Tax return');
  await away('Tax return').locator('.primary').dragTo(seen('Marketing').locator('.primary'));
  await notice.getByText('Moved Tax return to Marketing').waitFor();
  assert.equal(await shelf.isVisible(),false);
  await notice.getByRole('button',{name:'Undo'}).click();
  await away('Tax return').waitFor();
  assert.equal(await seen('Tax return').count(),0,'Undo hides it again');
  // The lower half of the row above is its own place.
  const above = seen(before[before.indexOf('Tax return')-1]).locator('.primary'),{height} = await above.boundingBox();
  await away('Tax return').locator('.primary').dragTo(above,{targetPosition:{x:40,y:height-4}});
  await seen('Tax return').waitFor();
  assert.deepEqual(await names(list),before);
  await hide('Tax return');
  // Nothing goes into the block by a drag.
  await seen('Website').locator('.primary').dragTo(away('Tax return').locator('.primary'));
  assert.equal(await away('Website').count(),0);
  assert.equal(await notice.isVisible(),false);

  // The keyboard goes through the block, opens the menu and brings a row back.
  await away('Hidden').locator('.primary').focus();
  await page.keyboard.press('Enter');
  assert.equal(await away('Tax return').count(),0,'Enter folds the block');
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  assert.match(await tree.locator(':focus').getAttribute('title'),/^Open Tax return/);
  await page.keyboard.press('Tab');
  assert.equal(await tree.locator(':focus').getAttribute('data-action'),'show');
  await page.keyboard.press('Enter');
  await seen('Tax return').waitFor();
  assert.match(await tree.locator(':focus').getAttribute('title'),/^Open Tax return/,'the focus goes with the row');
  assert.deepEqual(await names(list),before);
}

async function small(view) {
  const {page,list,shelf,hide} = view;
  for (const name of ['Website','Renovation','Tax return','Morning photo walk']) await hide(name);
  for (const [width,height] of [[1280,480],[700,1000],[480,700]]) {
    await page.setViewportSize({width,height});
    await page.waitForTimeout(400);
    if (!await shelf.isVisible()) await page.locator('#sidebarToggle').first().click();
    await pinned(view,`${width} × ${height}`);
    await list.evaluate(el => {el.scrollTop = 9999});
    await pinned(view,`${width} × ${height}, scrolled`);
    await shot(page,`${width}-${height}`);
  }
}

async function restart(browser) {
  const {page,list,shelf,seen,away,names,hide,unfold,show} = await open(browser,true);
  await seen('Tax return').waitFor();
  const before = await names(list);
  await hide('Tax return');
  await hide('Website');
  await unfold();
  await reloadNative(page);
  await away('Website').waitFor();
  assert.deepEqual(await names(shelf),['Hidden','Product launch','Development','Website','Tax return']);
  assert.equal(await seen('Website').count(),0);
  await show('Product launch');
  await show('Tax return');
  assert.deepEqual(await names(list),before);
}

(async () => {
  const browser = await chromium.launch();
  const parts = {hideAndShow,hideProject,active,besideArchive,dragOut,small};
  try {
    for (const [name,part] of Object.entries(parts)) {
      const view = await open(browser);
      try {
        // The block opens as it was left, so the parts after the first need it open.
        if (part !== hideAndShow) {
          await view.hide('Tax return');
          await view.unfold();
          await view.show('Tax return');
        }
        await part(view);
      } catch (error) {
        await shot(view.page,'failed-'+name);
        throw error;
      }
      await checkOperations(view.page);
      await view.page.close();
    }
    await restart(browser);
    await checkAllOperations(browser);
    assert.deepEqual(errors,[]);
    console.log('A project and a chat go out of sight and come back to the same place, alone or together.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error,errors.join('\n'));
  process.exitCode = 1;
});
