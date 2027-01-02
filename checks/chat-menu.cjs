// The right button on a chat in the sidebar restarts, forks, renames, stops and deletes it, takes its own name back, and puts its agent to sleep.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');

const errors = [];
const CHOICES = ['Restart','Fork','Make Clown','Rename','Reset to Default Name','Change Icon','Change Color','Copy Address','Stop','Sleep','Work in Creative Studio','Hide','Archive','Delete'];

async function open(browser) {
  const page = await browser.newPage({viewport:{width:1280,height:900}});
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.stack ?? error.message));
  await page.goto(pathToFileURL('prototype.html').href+'#projects');
  const app = appOf(page),tree = app.locator('#projects');
  await tree.waitFor();
  const row = name => tree.locator('.row').filter({has:page.locator('.name',{hasText:new RegExp('^'+name+'$')})});
  const menu = app.locator('.sidebar-menu.show');
  const choice = name => menu.getByRole('menuitem',{name});
  const choose = async (chat,name) => {
    await row(chat).click({button:'right'});
    await choice(name).click();
  };
  const isFocused = name => row(name).locator('.primary').evaluate(el => el.getRootNode().activeElement === el);
  return {page,app,tree,row,menu,choice,choose,isFocused,current:() => tree.locator('.row.current .name').innerText(),
    question:tree.locator('.confirm:not(.piece)'),card:tree.locator('.piece')};
}
const shot = (page,name) => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/chat-menu-${name}.png`});

async function openMenu({page,row,menu,choice,isFocused,current}) {
  const before = await current(),box = await row('Backend').boundingBox();
  const at = {x:box.x + 60,y:box.y + 12};
  await page.mouse.click(at.x,at.y,{button:'right'});
  assert.deepEqual(await menu.locator('.main').allTextContents(),CHOICES);
  // The menu covers the row, so its head names the chat. Every row has an icon that is really drawn.
  assert.equal(await menu.locator('.menu-head .title').innerText(),'Backend');
  assert.equal(await menu.getByRole('menuitem').count(),CHOICES.length,'the head is no choice');
  assert.equal(await menu.locator('.pop-row .mark > *').evaluateAll(icons => icons.filter(el => el.getBoundingClientRect().width === 16).length),CHOICES.length);
  const size = place => place.evaluate(el => getComputedStyle(el).fontSize);
  for (const part of ['.title','.main'])
    assert.equal(await size(menu.locator(part).first()),await size(row('Backend').locator('.name')),'the text of the menu is as large as in the sidebar');
  const relief = name => choice(name).evaluate(el => getComputedStyle(el).boxShadow);
  await choice('Fork').hover();
  assert.notEqual(await relief('Fork'),'none','the row under the pointer is raised');
  assert.equal(await relief('Rename'),'none');
  const place = await menu.boundingBox();
  assert.ok(Math.abs(place.x - at.x) < 2 && Math.abs(place.y - at.y) < 2,'the menu is at the pointer');
  assert.ok(await choice('Stop').isDisabled(),'an idle agent has nothing to stop');
  assert.ok(await choice('Copy Address').isDisabled(),'a chat of the samples has no agent');
  await shot(page,'open');
  await page.keyboard.press('Escape');
  assert.ok(await isFocused('Backend'));
  await page.keyboard.press('Shift+F10');
  await menu.waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await current(),before,'the menu opens no other chat');
  // An agent that sleeps has no process to restart.
  await row('Tax return').click({button:'right'});
  assert.ok(await choice('Restart').isDisabled());
  assert.ok(await choice('Sleep').isDisabled());
  assert.ok(await choice('Rename').isEnabled());
  await page.keyboard.press('Escape');
}

async function rename({page,row,choose,card,isFocused,current}) {
  const before = await current(),field = card.getByRole('textbox',{name:'Name'});
  await choose('Backend','Rename');
  assert.equal(await field.inputValue(),'Backend');
  assert.deepEqual((await card.innerText()).match(/\w+/g),['Cancel','Apply'],'the card does not repeat what the user chose');
  await shot(page,'rename');
  await page.keyboard.type('Discarded');
  await page.keyboard.press('Escape');
  assert.equal(await card.count(),0);
  await choose('Backend','Rename');
  await page.keyboard.type('Discarded');
  await card.getByRole('button',{name:'Cancel'}).click();
  assert.equal(await card.count(),0);
  await row('Backend').locator('.primary').press('F2');
  await page.keyboard.type('Payments');
  await page.keyboard.press('Enter');
  await row('Payments').waitFor();
  assert.ok(await isFocused('Payments'));
  assert.equal(await current(),before);
  // The page of the chat takes the name over.
  await row('Payments').locator('.primary').click();
  await page.waitForTimeout(500);
  assert.equal(await current(),'Payments');
}

// The name from before the first rename comes back, also in a chat whose page is not loaded.
async function resetName({page,row,choice,choose}) {
  const isOff = async name => {
    await row(name).click({button:'right'});
    const off = await choice('Reset to Default Name').isDisabled();
    await page.keyboard.press('Escape');
    return off;
  };
  for (const name of ['Website','Tax return']) {
    assert.ok(await isOff(name),'nobody renamed this chat');
    for (const [from,to] of [[name,'First name'],['First name','Second name']]) {
      await choose(from,'Rename');
      await page.keyboard.type(to);
      await page.keyboard.press('Enter');
    }
    await choose('Second name','Reset to Default Name');
    await row(name).waitFor();
    assert.ok(await isOff(name));
  }
}

// A chat takes an icon also while its page is not loaded, and the open chat shows it in its header.
async function changeIcon({page,tree,row,choose}) {
  const piece = tree.locator('.piece'),mark = name => row(name).locator('.harness').first().evaluate(el => el.src ?? el.querySelector('image').getAttribute('href'));
  for (const name of ['Website','Payments']) {
    const before = await mark(name);
    const open = async () => {
      await choose(name,'Change Icon');
      assert.ok(await piece.getByRole('radio',{name:'Agent icon'}).isChecked());
      assert.ok((await piece.locator('legend').boundingBox()).width <= 1,'the card does not repeat what the user chose');
      await piece.getByRole('button',{name:'More icons'}).click();
      await piece.locator('.icon-library').getByRole('radio',{name:'Paw',exact:true}).check();
      assert.notEqual(await mark(name),before,'the row shows the icon at once');
    };
    await open();
    await shot(page,'icons-'+name.toLowerCase());
    await page.keyboard.press('Escape');
    assert.equal(await mark(name),before,'Escape brings the old icon back');
    await open();
    await piece.getByRole('button',{name:'Apply'}).click();
    assert.equal(await piece.count(),0);
    assert.notEqual(await mark(name),before);
  }
}

// Whether a chat stands inside the card of another one.
const isInside = (row, name, source) => row(name).evaluate((el, source) => el.parentElement.parentElement.closest('.entry')?.querySelector('.row .name').textContent === source,source);
async function dragTo({page,tree,row}, name, project) {
  const middle = async place => {
    await place.scrollIntoViewIfNeeded();
    const {x,y,height} = await place.boundingBox();
    return [x + 60,y + height / 2];
  };
  const target = tree.locator('.row.group').filter({hasText:project});
  const to = await middle(target);
  await page.mouse.move(...await middle(row(name)));
  await page.mouse.down();
  await page.mouse.move(...to,{steps:6});
  await page.mouse.up();
  await tree.getByText(`Moved ${name} to ${project}`).waitFor();
}

async function fork({page,tree,row,choice,choose,current}) {
  await choose('Payments','Fork');
  await row('Fork: Payments').waitFor();
  await page.waitForTimeout(500);
  assert.equal(await current(),'Fork: Payments');
  assert.ok(await isInside(row,'Fork: Payments','Payments'),'a fork stands inside its source');
  await tree.getByTitle('Hide 3 helpers and 1 fork of Payments').waitFor();
  await shot(page,'fork');
  await row('Fork: Payments').click({button:'right'});
  assert.equal(await choice('Make Clown').count(),1,'a fork is no helper');
  await page.keyboard.press('Escape');
  // Folded, the source has the icon of the fork.
  await tree.getByTitle('Hide 3 helpers and 1 fork of Payments').click();
  await tree.locator('.dot[title^="Open Fork: Payments"]').waitFor();
  await shot(page,'fork-folded');
  await tree.getByTitle('Show 3 helpers and 1 fork of Payments').click();
}
// A copy names its source, also from the archive, until the source is deleted.
async function sourceOfFork({page,app,row,choose,current}) {
  const parts = app.locator('#chatOrigin button:visible'),open = async name => {
    await row(name).locator('.primary').click();
    await app.locator('#paneTitle').filter({hasText:name}).waitFor();
  };
  await open('Fork: Payments');
  await parts.filter({hasText:/^Payments$/}).waitFor();
  assert.equal(await app.locator('#chatOrigin').getByTitle('Copy of Payments').locator('svg').count(),1);
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/chat-menu-origin.png'});
  await parts.click();
  assert.equal(await current(),'Payments');
  assert.ok(await app.locator('#chatOrigin').isHidden(),'an ordinary chat has no origin');
  await open('Fork: Payments');
}

// The button below an answer opens a chat that ends with this answer. The chat before has two messages of the user.
async function forkFromAnswer({page,app,tree,row,current}) {
  const source = 'Fork: Payments',name = 'Fork: '+source;
  assert.equal(await current(),source);
  await app.locator('#paneTitle').filter({hasText:source}).waitFor();
  const bubbles = app.locator('#chat .bubble'),first = app.locator('#chat .turn').first();
  await bubbles.nth(1).waitFor();
  assert.equal(await app.locator('.turn>.acts [data-fork]').count(),0,'a message of the user has no Fork');
  const words = await bubbles.first().innerText();
  await first.getByRole('button',{name:'Fork from this answer'}).focus();
  await page.keyboard.press('Enter');
  await row(name).waitFor();
  assert.equal(await current(),name);
  const names = await tree.locator('.row .name').allTextContents();
  assert.equal(names.indexOf(name),names.indexOf(source) + 1);
  assert.ok(await isInside(row,name,source));
  await app.locator('#paneTitle').filter({hasText:name}).waitFor();
  assert.deepEqual(await bubbles.allInnerTexts(),[words]);
  assert.equal(await app.locator('#input').inputValue(),'');
  await shot(page,'fork-from-answer');
}

async function stopAndRestart({page,row,choice,choose,question,menu}) {
  // Its page is not loaded yet, and the agent works.
  await choose('Release notes','Restart');
  await question.getByText('is still working').waitFor();
  await shot(page,'restart');
  await question.getByRole('button',{name:'Cancel'}).click();
  await choose('Release notes','Stop');
  await row('Release notes').and(page.locator(':not(.s-working)')).waitFor();
  await row('Release notes').click({button:'right'});
  assert.ok(await choice('Stop').isDisabled());
  await choice('Restart').click();
  assert.equal(await question.count(),0,'an idle agent restarts at once');
  assert.equal(await menu.count(),0);
}

// While the agent of the open chat restarts, the clown runs above the message field and nothing else tells about it.
async function clown({page,app,choose,current}) {
  const wait = app.locator('#restarting');
  // The chat that opens after the deletion can still be in the restart from before.
  await wait.waitFor({state:'hidden'});
  // The restart lasts about a second, so the page itself waits for the clown and reads all at once.
  const seeing = wait.evaluate(async view => {
    const next = () => new Promise(requestAnimationFrame);
    while (view.hidden) await next();
    for (const at = performance.now(); performance.now() - at < 550;) await next();
    const box = el => el.getBoundingClientRect(),part = id => document.getElementById(id);
    return {text:view.innerText.trim(),clown:!!view.querySelector('.circus-stage svg'),plate:!part('status').hidden,
      lines:part('chat').querySelectorAll('.now').length,isAbove:box(view).bottom <= box(part('composer')).top};
  });
  await choose(await current(),'Restart');
  const {text,...seen} = await seeing;
  await shot(page,'clown');
  assert.match(text,/^Restarting .+…$/);
  assert.deepEqual(seen,{clown:true,plate:false,lines:0,isAbove:true},'only the clown above the message field tells about the restart');
  await wait.waitFor({state:'hidden'});
  assert.ok(await app.locator('#input').isEnabled());
}

async function sleep({page,app,tree,row,choice,choose,question,current}) {
  const names = () => tree.locator('.row .name').allTextContents(),before = await names(),shown = await current();
  const asleep = name => row(name).and(page.locator('.asleep'));
  await choose('Competitor research','Sleep');
  await question.getByText('is still working').waitFor();
  await question.getByRole('button',{name:'Cancel'}).click();
  assert.equal(await asleep('Competitor research').count(),0);
  await choose('Competitor research','Sleep');
  await question.getByRole('button',{name:'Stop and sleep'}).click();
  await asleep('Competitor research').waitFor();
  await choose('Website','Sleep');
  await asleep('Website').waitFor();
  assert.equal(await question.count(),0,'an idle agent sleeps at once');
  assert.deepEqual(await names(),before,'a chat that sleeps stays in its place');
  assert.equal(await current(),shown);
  await shot(page,'asleep');
  await row('Competitor research').click({button:'right'});
  for (const name of ['Restart','Stop','Sleep']) assert.ok(await choice(name).isDisabled(),name);
  await page.keyboard.press('Escape');
  // Its page was not loaded yet. The work does not go on when it opens.
  await row('Competitor research').locator('.primary').click();
  await app.locator('#chat').getByText('Stopped after').waitFor();
  assert.equal(await asleep('Competitor research').count(),1);
  // A message wakes the agent.
  await row('Website').locator('.primary').click();
  await app.locator('#paneTitle').filter({hasText:'Website'}).waitFor();
  await app.locator('#input').fill('Continue');
  await app.locator('#input').press('Enter');
  await row('Website').and(page.locator(':not(.asleep)')).waitFor();
}

async function remove(view) {
  const {page,app,tree,row,choose,question,current} = view,inner = 'Fork: Fork: Payments';
  await choose('Fork: Payments','Delete');
  await question.getByText('Delete Fork: Payments with 1 fork?').waitFor();
  await shot(page,'delete');
  await question.getByRole('button',{name:'Cancel'}).click();
  assert.equal(await row('Fork: Payments').count(),1);
  // Undo puts it back into its source. Outside it is a chat of its own.
  await dragTo(view,inner,'Development');
  assert.equal(await isInside(row,inner,'Fork: Payments'),false);
  await tree.getByRole('button',{name:'Undo'}).click();
  assert.ok(await isInside(row,inner,'Fork: Payments'));
  await dragTo(view,inner,'Development');
  await choose('Fork: Payments','Delete');
  await question.getByRole('button',{name:'Delete',exact:true}).click();
  await row('Fork: Payments').waitFor({state:'detached'});
  assert.notEqual(await current(),'Fork: Payments');
  await row('Fork: Fork: Payments').locator('.primary').click();
  await app.locator('#paneTitle').filter({hasText:'Fork: Fork: Payments'}).waitFor();
  assert.ok(await app.locator('#chatOrigin').isHidden(),'a deleted source is no place to go to');
}
async function archivedSource(view) {
  const {app,tree,row,choose,question} = view;
  const archive = async () => {
    await choose('Payments','Archive');
    // One of its helpers can still work.
    await row('Payments').or(question).first().waitFor();
    if (await question.count()) await question.getByRole('button',{name:'Archive'}).click();
    await row('Payments').waitFor({state:'detached'});
  };
  const agent = app.locator('#agent');
  await row('Payments').locator('.primary').click();
  await app.locator('#paneTitle').filter({hasText:/^Payments$/}).waitFor();
  const former = await agent.textContent();
  await app.locator('#agent:enabled').click();
  await app.locator('.pop.show .pop-row').filter({hasNotText:former}).first().click();
  await agent.filter({hasNotText:former}).waitFor();
  await choose('Payments','Fork');
  await app.locator('#paneTitle').filter({hasText:/^Fork: Payments$/}).waitFor();
  assert.equal(await agent.textContent(),former,'a fork does not get the agent that waits for the next message');
  await archive();
  await tree.getByText('Archived Payments, 3 helpers and 1 fork').waitFor();
  assert.equal(await row('Fork: Payments').count(),0,'a fork goes with its source');
  await tree.getByRole('button',{name:'Undo'}).click();
  await row('Fork: Payments').locator('.primary').click();
  await dragTo(view,'Fork: Payments','Development');
  await archive();
  await app.locator('#chatOrigin button:visible').filter({hasText:/^Payments$/}).click();
  await app.locator('#paneTitle').filter({hasText:/^Payments$/}).waitFor();
  await app.locator('#restoreChat').waitFor();
}

(async () => {
  const browser = await chromium.launch();
  try {
    const view = await open(browser);
    await openMenu(view);
    await rename(view);
    await resetName(view);
    await changeIcon(view);
    await fork(view);
    await sourceOfFork(view);
    await forkFromAnswer(view);
    await stopAndRestart(view);
    await remove(view);
    await clown(view);
    await sleep(view);
    await archivedSource(view);
    assert.deepEqual(errors,[]);
    console.log('The menu of a chat restarts, forks, renames, stops and deletes it, and puts its agent to sleep.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
