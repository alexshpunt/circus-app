// The clowns stand in a panel above the projects: creation, look, name, archive and deletion.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {projectRow} = require('./lib/projects.cjs');
const {followOperations,checkOperations} = require('./lib/operations.cjs');

const errors = [];
async function shot(page, name) {
  if (!process.env.SHOTS) return;
  const places = [page.locator('html').first(),page.locator('.shell').first(),appOf(page).locator('html').first()];
  const paint = theme => Promise.all(places.map(place => place.evaluate((root,theme) => {root.dataset.theme = theme},theme)));
  for (const [look,theme] of [['dark','ink'],['light','paper']]) {
    await paint(theme);
    await page.waitForTimeout(500);
    await page.screenshot({path:`${process.env.SHOTS}/clowns-${name}-${look}.png`});
  }
}
/** The private projects and the personal memory in the settings of the chat of a clown. */
async function checkSight(app, named, choose, shot) {
  const tree = app.locator('#projects'),dots = app.locator('#chatOptions'),card = app.locator('.chat-options');
  const boxes = card.locator('.clown-sight input'),box = name => card.getByRole('checkbox',{name,exact:true});
  const names = () => boxes.evaluateAll(all => all.map(box => box.closest('label').textContent.trim()));
  const states = () => boxes.evaluateAll(all => all.map(({checked,disabled}) => disabled ? 'around' : checked ? 'on' : 'off'));
  const open = async name => {
    await named(name).locator('.primary').click();
    await dots.click();
    await card.locator('.clown-sight').waitFor();
  };
  const close = () => app.locator('body').press('Escape');
  await open('Pepe');
  assert.deepEqual(await names(),['Personal memory'],'a project that is not private is not here');
  await close();
  for (const name of ['Development','Product launch']) await choose(projectRow(tree,name),/^Private/);
  await open('Pepe');
  assert.deepEqual(await names(),['Personal memory','Product launch','Development']);
  assert.deepEqual(await states(),['on','on','on'],'a new clown sees everything');
  await shot('sight');
  const note = card.getByText('It keeps notes of its own.',{exact:false});
  assert.equal(await note.isVisible(),false);
  await box('Personal memory').uncheck();
  await note.waitFor();
  await box('Product launch').press('Space');
  await card.locator('.clown-projects input:disabled').waitFor({state:'attached'});
  assert.deepEqual(await states(),['off','off','around'],'who does not see a project sees nothing in it');
  assert.equal(await box('Product launch').evaluate(node => node === document.activeElement),true,'the focus stays');
  await shot('sight-closed');
  await close();
  await open('Coco');
  assert.deepEqual(await states(),['on','on','on'],'the choice is for one clown');
  await close();
  await open('Pepe');
  await box('Product launch').check();
  await card.locator('.clown-projects input:disabled').waitFor({state:'detached'});
  assert.deepEqual(await states(),['off','on','on']);
  await close();
  await choose(projectRow(tree,'Product launch'),/^Private/);
  await choose(projectRow(tree,'Development'),/^Private/);
  await open('Pepe');
  assert.deepEqual(await names(),['Personal memory']);
  await close();
  await named('Coco').locator('.primary').click();
}
/** The clown that comes with Circus greets the user, goes into the archive and comes back. */
async function checkGuide(page, {app,tree,panel,dialog,named,choose,create}) {
  await named('Ringmaster').waitFor();
  assert.equal(await panel.locator('.children .row').count(),1);
  await named('Ringmaster').locator('.primary').click();
  await app.getByRole('heading',{name:'Hi! I am Ringmaster.'}).waitFor();
  await app.locator('#clownWords').getByText('I know how Circus works.',{exact:false}).waitFor();
  for (const id of ['#machine','#folder','#openSession']) assert.equal(await app.locator(id).isVisible(),false,id);
  await shot(page,'guide');
  await named('Ringmaster').click({button:'right'});
  const menu = app.locator('.sidebar-menu.show');
  await menu.getByRole('menuitem',{name:'Archive',exact:true}).waitFor();
  assert.equal(await menu.getByRole('menuitem',{name:'Delete',exact:true}).count(),0,'it comes with Circus');
  await page.keyboard.press('Escape');
  await named('Ringmaster').locator('.primary').press('F2');
  await page.keyboard.press('Control+a');
  await page.keyboard.type('Bob');
  await page.keyboard.press('Enter');
  await choose(named('Bob'),'Archive');
  await panel.waitFor({state:'hidden'});
  await create.click();
  await dialog.getByText('Knows Circus and answers your questions about it').waitFor();
  await shot(page,'guide-away');
  await dialog.getByRole('button',{name:'Bring Back'}).click();
  await named('Bob').waitFor();
  await app.getByRole('heading',{name:'Hi! I am Bob.'}).waitFor();
  await panel.locator('.group').hover();
  await create.click();
  assert.equal(await dialog.getByRole('button',{name:'Bring Back'}).count(),0);
  await page.keyboard.press('Escape');
  await choose(named('Bob'),'Archive');
  await panel.waitFor({state:'hidden'});
}
/** A clown in a project stands in its list, moves to another project and goes with it. */
async function checkProject(page, {app,tree,panel,dialog,menu,choose}) {
  const project = projectRow(tree,'Development'),other = projectRow(tree,'Product launch');
  const nina = tree.locator('#list .row.topic').filter({has:page.locator('.name').getByText('Nina',{exact:true})});
  await choose(project,'New Clown');
  await dialog.getByRole('heading',{name:'New clown in Development'}).waitFor();
  assert.equal(await dialog.locator('.clown-away').count(),0);
  await dialog.locator('#new-name').fill('Nina');
  await dialog.locator('#new-task').fill('Look after the open pull requests');
  await shot(page,'project-new');
  await dialog.getByRole('button',{name:'Create'}).click();
  await nina.waitFor();
  const parentOf = () => nina.evaluate(row => row.closest('.project').querySelector('.row.group .name').textContent);
  assert.equal(await parentOf(),'Development','it is in the list of the project');
  assert.equal(await panel.locator('.name').getByText('Nina',{exact:true}).count(),0,'it is not above the projects');
  await shot(page,'project');
  await nina.click({button:'right'});
  await menu.getByRole('menuitem',{name:'Routines',exact:true}).waitFor();
  await page.keyboard.press('Escape');

  await nina.dragTo(other);
  assert.equal(await parentOf(),'Product launch');
  await nina.dragTo(project);
  assert.equal(await parentOf(),'Development');

  const confirm = tree.locator('.confirm');
  await choose(project,'Archive');
  await confirm.getByText('do not start until you restore',{exact:false}).waitFor();
  await confirm.getByRole('button',{name:/^(Stop and archive|Archive)$/}).click();
  await nina.waitFor({state:'detached'});
  await tree.locator('#notice').getByRole('button',{name:'Undo'}).click();
  await nina.waitFor();
  await choose(project,'Delete');
  await confirm.getByText('The routines of its clowns go too.',{exact:false}).waitFor();
  await confirm.getByRole('button',{name:'Delete',exact:true}).click();
  await nina.waitFor({state:'detached'});
}
async function check(page) {
  const app = appOf(page),tree = app.locator('#projects'),panel = tree.locator('#clowns'),dialog = tree.locator('dialog');
  const rows = panel.locator('.children .row'),named = name => rows.filter({has:page.locator('.name').getByText(name,{exact:true})});
  const create = tree.getByRole('button',{name:'New clown',exact:true}),menu = app.locator('.sidebar-menu.show');
  const choose = async (row, name) => {
    await row.click({button:'right'});
    await menu.getByRole('menuitem',{name,exact:typeof name === 'string'}).click();
  };
  const iconOf = name => named(name).locator('.primary img').first().getAttribute('src');
  await tree.waitFor();
  await followOperations(page);
  await checkGuide(page,{app,tree,panel,dialog,named,choose,create});

  // Without a clown there is only the button in the header.
  await create.waitFor();
  assert.equal(await panel.isVisible(),false);
  await create.click();
  await dialog.getByRole('button',{name:'Create'}).click();
  assert.equal(await dialog.locator('#validation').textContent(),'Enter a name.');
  await dialog.locator('#new-name').fill('Pip');
  assert.equal(await dialog.locator('#validation').textContent(),'','a new name takes the fault away');
  const faces = () => dialog.locator('.clown-faces img').evaluateAll(all => all.map(({src}) => src).join());
  const before = await faces();
  await dialog.locator('.clown-agents label').last().click();
  assert.notEqual(await faces(),before,'the shape tells the agent');
  for (const agent of await dialog.locator('.clown-agents label').all()) {
    await agent.click();
    await shot(page,'faces-'+(await agent.innerText()).trim().toLowerCase().replaceAll(' ','-'));
  }
  await dialog.locator('.clown-agents label').first().click();
  await dialog.locator('#clown-model').click();
  const models = dialog.locator('.clown-menu.show');
  await models.waitFor();
  await shot(page,'models');
  await page.keyboard.press('Escape');
  assert.equal(await dialog.isVisible(),true,'Escape closes only the menu');
  await dialog.locator('#new-task').fill('Look after my notes');
  await shot(page,'dialog');
  await dialog.getByRole('button',{name:'Create'}).click();

  await named('Pip').waitFor();
  await app.locator('#chat').getByText('Look after my notes').waitFor();
  assert.equal(await tree.locator('#list .name').getByText('Pip',{exact:true}).count(),0,'a clown stands only in its panel');
  assert.equal(await tree.locator('.sidebar-head [data-action=clown]').count(),0,'the panel has the button now');
  assert.ok((await iconOf('Pip')).startsWith('data:image/svg+xml,'));
  await shot(page,'panel');

  // The name of another clown is taken.
  await panel.locator('.group').hover();
  await panel.getByRole('button',{name:'New clown',exact:true}).click();
  await dialog.locator('#new-name').fill('pip');
  await dialog.locator('#new-name').press('Enter');
  assert.match(await dialog.locator('#validation').textContent(),/here already/);
  await dialog.locator('#new-name').fill('Coco');
  await dialog.locator('#new-name').press('Enter');
  await named('Coco').waitFor();
  // Its chat takes the focus when it opens, and a name that the user changes at this moment would lose it.
  await app.locator('#chat').getByText('I saved this message in Coco').waitFor();
  assert.deepEqual(await rows.locator('.name').allTextContents(),['Pip','Coco']);

  await named('Pip').click({button:'right'});
  const items = await menu.getByRole('menuitem').locator('.name').allTextContents();
  for (const name of ['Hide','Sleep','Fork','Reset to Default Name']) assert.ok(!items.includes(name),name);
  await page.keyboard.press('Escape');
  const old = await iconOf('Pip');
  await choose(named('Pip'),'New Clown Colors');
  assert.notEqual(await iconOf('Pip'),old);
  await named('Pip').locator('.primary').press('F2');
  await page.keyboard.press('Control+a');
  await page.keyboard.type('Pepe');
  await page.keyboard.press('Enter');
  await named('Pepe').waitFor();

  await checkSight(app,named,choose,shot.bind(null,page));

  // The panel folds, and the last clown takes it away.
  // It has the frame of a project, and its cards end where those of a project end.
  const edges = place => place.evaluateAll(all => all.slice(0,1).map(card => [card,card.querySelector('.children .row')].map(box => {
    const {left,right} = box.getBoundingClientRect();
    return [left,right];
  })));
  assert.deepEqual(await edges(panel.locator('> .project')),await edges(tree.locator('#list > .project:has(> .children .row)')));
  await page.locator('#agentChat').focus();
  await page.locator('#agentChat').selectOption({label:'Pepe'});
  await page.locator('#agentEvent').selectOption({label:'Asks a question'});
  await named('Pepe').and(tree.locator('.s-needs')).waitFor();
  await panel.locator('.group .primary').click();
  assert.equal(await rows.count(),0);
  await panel.locator('.crew .dot.s-needs[title^="Open Pepe"]').waitFor();
  await panel.locator('.crew .calls').getByText('1 needs you').waitFor();
  await shot(page,'folded');
  await page.locator('#agentEvent').selectOption({label:'Finishes'});
  await panel.locator('.crew .calls.s-needs').waitFor({state:'detached'});
  await panel.locator('.group .primary').click();
  // It asks first, because its routines do not start in the archive.
  await choose(named('Coco'),'Archive');
  const confirm = tree.locator('.confirm').getByRole('button',{name:/^(Stop and archive|Archive)$/});
  await Promise.race([confirm.waitFor(),named('Coco').waitFor({state:'detached'})]);
  if (await confirm.isVisible()) await confirm.click();
  await named('Coco').waitFor({state:'detached'});
  await choose(named('Pepe'),'Delete');
  await tree.getByText(/The folder with its notes stays: ~\/\.circus\/clowns\/pip/).waitFor();
  await shot(page,'delete');
  await tree.getByRole('button',{name:'Delete',exact:true}).last().click();
  await panel.waitFor({state:'hidden'});
  await create.waitFor();
  await checkProject(page,{app,tree,panel,dialog,menu,choose});
  await checkOperations(page);
}
(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({viewport:{width:1280,height:1000}});
    page.setDefaultTimeout(8000);
    page.on('pageerror',error => errors.push(error.stack ?? error.message));
    await page.goto(pathToFileURL('prototype.html').href+'#projects');
    try {
      await check(page);
    } catch (error) {
      // The page can be gone too, and its fault must not hide this one.
      await shot(page,'failed').catch(() => {});
      throw error;
    }
    await page.close();
    assert.deepEqual(errors,[]);
    console.log('A clown gets its panel, its look and its name, and leaves by the archive or for good.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error,errors.join('\n'));
  process.exitCode = 1;
});
