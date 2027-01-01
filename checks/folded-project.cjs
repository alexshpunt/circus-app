// A folded project shows its active chats and the projects in it as icons in a second line.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {projectRow} = require('./lib/projects.cjs');
const {followOperations,checkAllOperations} = require('./lib/operations.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');

const errors = [];
const shot = (page,name) => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/folded-project-${name}.png`});
async function open(browser) {
  const page = await browser.newPage({viewport:{width:1280,height:900}});
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.stack ?? error.message));
  await page.goto(pathToFileURL('prototype.html').href+'#projects');
  await followOperations(page);
  const app = appOf(page),tree = page.locator('#projects').first();
  const project = name => projectRow(tree,name),card = name => project(name).locator('../..');
  const icons = name => card(name).locator('> .crew .dot'),icon = (name,title) => card(name).locator(`> .crew .dot[title^="${title}"]`);
  const isOpen = async name => await project(name).getAttribute('aria-expanded') === 'true';
  await project('Renovation').waitFor();
  return {page,app,tree,project,card,icons,icon,isOpen};
}

async function happens(page, chat, event) {
  await page.locator('#agentChat').focus();
  await page.locator('#agentChat').selectOption({label:chat});
  await page.locator('#agentEvent').selectOption({label:event});
}

async function pressIcons({page,app,tree,project,card,icons,icon,isOpen}) {
  // The project inside has one icon with the state from below it. The chat that rests has none until it works.
  const titles = () => icons('Renovation').evaluateAll(all => all.map(({title}) => title));
  assert.deepEqual(await titles(),['Show Kitchen · Lighting: Finished, not read yet']);
  assert.match(await icons('Renovation').first().getAttribute('class'),/s-done/);
  assert.doesNotMatch(await project('Renovation').locator('..').getAttribute('class'),/s-/,'the state is on the icon and not on the row');
  await shot(page,'folded');
  await happens(page,'Bathroom tiles','Works');
  await icon('Renovation','Open Bathroom tiles').and(tree.locator('.s-working')).waitFor();
  assert.equal(await icons('Renovation').count(),2);

  // The chat opens, and the project stays folded with the focus on the icon.
  await icon('Renovation','Open Bathroom tiles').click();
  await app.locator('#paneTitle',{hasText:'Bathroom tiles'}).waitFor();
  await icon('Renovation','Open Bathroom tiles').and(tree.locator('.on')).waitFor();
  assert.equal(await isOpen('Renovation'),false);
  await app.locator('#chat').click({position:{x:5,y:5}});
  assert.equal(await isOpen('Renovation'),false,'a press in the chat unfolds nothing');
  await shot(page,'chat');

  // A press between and beside the icons is a press on the project.
  const line = await card('Renovation').locator('.crew').boundingBox();
  await page.mouse.click(line.x + line.width - 20,line.y + line.height / 2);
  assert.equal(await isOpen('Renovation'),true);
  assert.equal(await card('Renovation').locator('> .crew').count(),0);
  assert.equal(await isOpen('Kitchen'),true);
  await project('Kitchen').click();
  await project('Renovation').click();

  // The icon of a project unfolds the way to it.
  await icon('Renovation','Show Kitchen').click();
  assert.deepEqual([await isOpen('Renovation'),await isOpen('Kitchen')],[true,true]);
  await project('Renovation').click();
}

// The line goes with the last active chat and comes back with the next one, and the project stays folded.
async function lineComesAndGoes({page,app,tree,project,card,icon,isOpen}) {
  await project('Renovation').click();
  await tree.getByTitle(/^Open Lighting/).click();
  await app.locator('#paneTitle',{hasText:'Lighting'}).waitFor();
  await project('Renovation').click();
  await icon('Renovation','Show Kitchen').waitFor({state:'detached'});
  // The user sees the end of the work, so nothing is left to tell.
  await icon('Renovation','Open Bathroom tiles').click();
  await app.locator('#paneTitle',{hasText:'Bathroom tiles'}).waitFor();
  await happens(page,'Bathroom tiles','Finishes');
  await card('Renovation').locator('.crew').waitFor({state:'detached'});
  assert.doesNotMatch(await card('Renovation').getAttribute('class'),/lined/);
  await shot(page,'rests');
  await happens(page,'Bathroom tiles','Works');
  await icon('Renovation','Open Bathroom tiles').waitFor();
  assert.equal(await isOpen('Renovation'),false);
}

// Calls rise from the helpers of a chat in a project inside.
async function callsFromBelow({page,project,card,icons,icon}) {
  await project('Product launch').click();
  const marks = await icons('Product launch').evaluateAll(all => all.map(({title,className}) => [title.split(' · ')[0],/s-\w+/.exec(className)?.[0]]));
  assert.deepEqual(marks.filter(([,mark]) => ['s-needs','s-failed'].includes(mark)).map(([title]) => title),['Open Budget','Open Invoices']);
  await card('Product launch').locator('.crew .calls',{hasText:'1 needs you'}).waitFor();
  await happens(page,'Payment logs','Asks a question');
  await card('Product launch').locator('.crew .calls',{hasText:'2 need you'}).waitFor();
  await icon('Product launch','Show ').and(card('Product launch').locator('.dot.s-needs[title*="Payment logs: Asks a question"]')).waitFor();
  await shot(page,'calls');
  // The +N of a line that has no room for all icons is checked in helpers.cjs. A narrow sidebar still fits these.
  await page.locator('#projects').first().evaluate(mount => { mount.style.width = '240px'; });
  await shot(page,'narrow');
  const [end,words] = await Promise.all([icons('Product launch').last().boundingBox(),card('Product launch').locator('.calls').boundingBox()]);
  assert.ok(end.x + end.width <= words.x,'the words cover an icon');
  await page.locator('#projects').first().evaluate(mount => { mount.style.width = ''; });
}

// An agent waits for what it runs in the background, until it says that its task is done. A server that it left is no work.
async function leftInBackground(page) {
  const folder = '/home/ada/shop',tree = page.locator('#projects').first();
  await openWithDisks(page,{disks:{'':createDisk(folder,{})},reply:'The shop runs.'});
  await tree.getByTitle('New project',{exact:true}).click();
  await tree.locator('#new-name').fill('Garden');
  await page.keyboard.press('Enter');
  await tree.getByTitle('New chat in Garden',{exact:true}).click();
  await openChat(page,{title:'Shop',session:'shop',folder});
  await tree.locator('.row.topic.current',{hasText:'Shop'}).waitFor();
  await projectRow(tree,'Garden').click();
  const icon = projectRow(tree,'Garden').locator('../..').locator('> .crew .dot[title^="Open Shop"]');
  const runs = state => page.evaluate(state => {
    tell('shop',{sessionUpdate:'terminal_update',terminalId:'server',command:'node watch.mjs',capabilities:{cancel:{}}});
    tell('shop',{sessionUpdate:'state_update',state,background:[{type:'terminal',terminalId:'server'}],...(state === 'idle' && {stopReason:'end_turn'})});
  },state);
  const markDone = (...times) => page.evaluate(times => fromApp({type:'agents',message:{op:'ready',agents:[{id:'pi',name:'Pi',options:[]}],folders:['~'],
    done:times.map(time => ({agent:'pi',session:'shop',time}))}}),times);
  await markDone();
  await runs('running');
  await icon.and(tree.locator('.s-working')).waitFor();
  await runs('idle');
  await icon.and(tree.locator(':not(.s-working)')).waitFor();
  // The chat is on the screen, so the user sees the result at once.
  await markDone('2026-01-01T10:00:00.000Z');
  await icon.waitFor({state:'detached'});
  // A message of the user takes the mark away, and the agent can wait for the server again.
  await markDone();
  await icon.waitFor();
}

async function nameOnly({page,app,project,card,isOpen}) {
  const choose = async name => {
    await app.locator('#foot button[title^="Settings"]').click();
    await app.locator('#sections button').filter({hasText:/^\s*Projects\s*$/}).click();
    await shot(page,'settings');
    await app.locator('.example-choice',{hasText:name}).click({position:{x:40,y:20}});
    assert.equal(await app.getByRole('radio',{name}).isChecked(),true);
    await page.keyboard.press('Escape');
  };
  await choose('Name only');
  assert.equal(await card('Renovation').locator('.crew').count(),0);
  assert.match(await project('Product launch').locator('..').getAttribute('class'),/s-needs/,'the row has the most urgent state');
  await shot(page,'name-only');
  await page.reload();
  await project('Renovation').waitFor();
  assert.equal(await card('Renovation').locator('.crew').count(),0,'the choice stays');
  await choose('Second line');
  assert.equal(await card('Renovation').locator('.crew').count(),1);
}

(async () => {
  const browser = await chromium.launch();
  try {
    const view = await open(browser);
    await pressIcons(view);
    await lineComesAndGoes(view);
    await callsFromBelow(view);
    await checkAllOperations(browser);
    await nameOnly(view);
    const native = await browser.newPage({viewport:{width:1280,height:900}});
    native.setDefaultTimeout(8000);
    native.on('pageerror',error => errors.push(error.stack ?? error.message));
    await leftInBackground(native);
    assert.deepEqual(errors,[]);
    console.log('A folded project shows its active chats and the projects in it as icons. An icon opens its chat and leaves the project folded, calls rise from any depth, and the settings take the line away.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
