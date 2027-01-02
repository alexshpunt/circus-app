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
const portrait = row => row.locator('.primary .harness').first().evaluate(mark =>
  mark.querySelector('image')?.getAttribute('href') ?? mark.getAttribute('src'));
/** Another agent goes on below what stands in the chat, from the next message on. text: a message in the chat. */
async function checkAgent(page, app, row, text, isClown) {
  await row.locator('.primary').click();
  const chat = app.locator('#chat'),button = app.locator('#agent'),model = app.locator('#modelChip');
  await chat.getByText(text).first().waitFor();
  const former = (await button.textContent()).trim(),icon = await portrait(row);
  const [left,right] = await Promise.all([button.boundingBox(),model.boundingBox()]);
  assert.ok(left.x < right.x,'the agent stands left of the model');
  await button.click();
  await shot(page,'agents');
  await app.locator('.pop.show').getByText('Codex',{exact:true}).click();
  await button.getByText('Codex',{exact:true}).waitFor();
  assert.notEqual(former,'Codex');
  // The user thinks again, and nothing happened.
  await button.press('Enter');
  await app.locator('.pop.show').getByText(former,{exact:true}).click();
  await button.getByText(former,{exact:true}).waitFor();
  await button.press('Enter');
  await app.locator('.pop.show').getByText('Codex',{exact:true}).click();
  await button.getByText('Codex',{exact:true}).waitFor();
  assert.equal(await chat.locator('.new-agent').count(),0);
  const kept = await button.evaluate(own => own.ownerDocument.defaultView.demo.snapshot());
  assert.deepEqual([kept.harness === 'codex',kept.next.harness],[false,'codex'],'the next start of the app keeps the choice');
  assert.equal(await portrait(row),icon,'the former agent has the chat until the next message');
  await chat.getByText(text).first().waitFor();
  await app.locator('#input').click();
  await page.keyboard.type('Go on with the notes');
  await page.keyboard.press('Enter');
  await chat.locator('.new-agent').getByText('Codex goes on from here').waitFor();
  assert.notEqual(await portrait(row),icon,'the row has the mark of the new agent');
  await chat.getByText(text).first().waitFor();
  await shot(page,isClown ? 'new-agent' : 'new-agent-of-chat');
}
/** A clown of a project stands in the panel with the name of the project, and stays when the project goes. */
async function checkProject(page, {app,tree,panel,dialog,menu,choose}) {
  const project = projectRow(tree,'Development'),other = projectRow(tree,'Product launch');
  const named = {has:page.locator('.name').getByText('Nina',{exact:true})},nina = panel.locator('.row.topic').filter(named);
  await choose(project,'New Clown');
  await dialog.getByRole('heading',{name:'New clown in Development'}).waitFor();
  assert.equal(await dialog.locator('.clown-away').count(),0);
  await dialog.locator('#new-name').fill('Nina');
  await dialog.locator('#new-task').fill('Look after the open pull requests');
  await shot(page,'project-new');
  await dialog.getByRole('button',{name:'Create'}).click();
  await nina.waitFor();
  // The chat of the new clown connects after the question opened. It must not take the focus and close it.
  const question = tree.locator('.confirm');
  await choose(project,'Close Project');
  await question.waitFor();
  await app.locator('#input:not([disabled])').waitFor();
  await question.getByRole('button',{name:'Cancel'}).click();
  const placeOf = () => nina.locator('.of').innerText();
  assert.equal(await placeOf(),'Development','the panel names its project');
  assert.equal(await tree.locator('#list .row.topic').filter(named).count(),0,'the project does not show it a second time');
  await shot(page,'project');
  await nina.click({button:'right'});
  await menu.getByRole('menuitem',{name:'Routines',exact:true}).waitFor();
  await page.keyboard.press('Escape');

  // The middle of the card is its chevron, so a drag begins at the name.
  await nina.locator('.name').dragTo(other);
  assert.equal(await placeOf(),'Development','no drag changes its project');
  assert.equal(await other.locator('xpath=..').locator('.row.topic').filter(named).count(),0);

  const confirm = tree.locator('.confirm');
  await choose(project,'Close Project');
  await confirm.getByRole('button',{name:/^(Stop and close|Close)$/}).click();
  await project.waitFor({state:'detached'});
  await nina.waitFor();
  assert.equal(await placeOf(),'Development','a closed project keeps its clown');
  await page.keyboard.press('Control+,');
  await app.locator('#sections button').filter({hasText:/^\s*Projects\s*$/}).click();
  const kept = app.locator('.settings-projects');
  await kept.getByTitle('Delete Development',{exact:true}).click();
  assert.equal(await kept.locator('dialog').getByText('Nina').count(),0,'the deletion does not touch the clown');
  await shot(page,'project-delete');
  await kept.getByRole('button',{name:'Delete project'}).click();
  await kept.getByTitle('Delete Development',{exact:true}).waitFor({state:'detached'});
  await page.keyboard.press('Escape');
  await nina.waitFor();
  assert.equal(await nina.locator('.of').count(),0,'it is bound to no project now');
  await choose(nina,'Delete');
  await tree.getByRole('button',{name:'Delete',exact:true}).last().click();
  await panel.waitFor({state:'hidden'});
}
async function check(page) {
  const app = appOf(page),tree = app.locator('#projects'),panel = tree.locator('#clowns'),dialog = tree.locator('dialog');
  const rows = panel.locator('.children .row'),named = name => rows.filter({has:page.locator('.name').getByText(name,{exact:true})});
  const create = tree.getByRole('button',{name:'New clown',exact:true}),menu = app.locator('.sidebar-menu.show');
  const choose = async (row, name) => {
    await row.click({button:'right'});
    await menu.getByRole('menuitem',{name,exact:typeof name === 'string'}).click();
  };
  const iconOf = name => portrait(named(name));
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
  const faces = () => dialog.locator('.clown-faces .harness image').evaluateAll(all => all.map(image => image.getAttribute('href')).join());
  const marks = dialog.locator(':is(.clown-faces,.clown-agents) .harness');
  const root = page.locator('.shell'),icons = await root.getAttribute('data-icons');
  for (const mode of ['Line','Relief']) {
    await root.evaluate((el,mode) => el.dataset.icons = mode,mode);
    const count = await marks.count();
    assert.ok(count > 6);
    assert.equal(await marks.locator('> svg > image:visible').count(),mode === 'Relief' ? count : 0);
    assert.equal(await marks.locator('> svg > g:visible').count(),mode === 'Line' ? count : 0);
    if (mode === 'Line') {
      const hats = await dialog.locator('.clown-faces .harness > svg > g > path:first-child').evaluateAll(all => all.map(path => path.getAttribute('d')));
      assert.equal(new Set(hats).size,6,'the six hats differ without color');
      await shot(page,'minimal');
    }
  }
  await root.evaluate((el,icons) => icons ? el.dataset.icons = icons : el.removeAttribute('data-icons'),icons);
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
  await checkAgent(page,app,named('Pepe'),'Look after my notes',true);
  await checkAgent(page,app,tree.locator('.row.topic').filter({hasText:'Product name'}),'Give me three names for a travel journal.');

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
