// The instructions of a project and of all projects: the way from the sidebar, the field, the changes with a way back, and the
// row in the answer of the agent that changed them.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf,putGuideAway} = require('./lib/app.cjs');
const {projectRow,chooseIn} = require('./lib/projects.cjs');
const uneven = require('./lib/gaps.cjs');

const PROTOTYPE = pathToFileURL('prototype.html').href + '#projects';
const errors = [],shots = process.env.SHOTS;
async function shot(page, name) {
  if (!shots) return;
  for (const [look,theme] of [['dark','ink'],['light','paper']]) {
    await Promise.all([page,appOf(page)].map(place => place.locator('html').first().evaluate((root, theme) => {root.dataset.theme = theme},theme)));
    await page.waitForTimeout(300);
    await page.screenshot({path:`${shots}/instructions-${name}-${look}.png`});
  }
}
const isEven = async app => assert.deepEqual((await app.locator('body').evaluate(uneven)).problems,[]);
const write = (page, place, text) => page.evaluate(([place,text]) => window.runner.sampleInstructions.write(place,text,{agent:'pi',session:'Website'}),[place,text]);
const fieldIn = place => ({
  text:place.locator('textarea'),save:place.getByRole('button',{name:'Save',exact:true}),cancel:place.getByRole('button',{name:'Cancel',exact:true}),
  news:place.getByRole('status'),changes:place.locator('.instructions-steps>summary'),step:at => place.locator('.instructions-steps li>details').nth(at)
});

async function checkProject(page) {
  const app = appOf(page);
  await chooseIn(projectRow(app.locator('#projects'),'Development'),'Instructions…');
  const row = app.locator('.settings-page li').filter({has:page.locator('.named').getByText('Development',{exact:true})}),{text,save,cancel,news,changes,step} = fieldIn(row);
  await text.and(app.locator(':focus')).waitFor();
  assert.match(await text.inputValue(),/--port 4000/);
  assert.ok(await save.isDisabled());
  // An edit stays when an agent changes the text meanwhile, and the page says so.
  await text.fill('Mine.');
  await write(page,'Development','Use pnpm.');
  await news.getByText('changed while you edited them').waitFor();
  assert.equal(await text.inputValue(),'Mine.');
  await shot(page,'changed-meanwhile');
  await cancel.click();
  assert.equal(await text.inputValue(),'Use pnpm.');
  await text.fill('Mine.');
  await save.press('Enter');
  await changes.getByText('4 changes').waitFor();
  assert.ok(await save.isDisabled());
  await changes.press('Enter');
  await step(0).getByText('You',{exact:true}).waitFor();
  await step(1).getByText('Website',{exact:true}).waitFor();
  await step(1).locator('summary').first().press('Enter');
  await step(1).locator('.code-row.added').getByText('Use pnpm.').waitFor();
  await isEven(app);
  await shot(page,'difference');
  await step(1).getByRole('button',{name:'Bring back this text'}).click();
  await changes.getByText('5 changes').waitFor();
  assert.equal(await text.inputValue(),'Use pnpm.');
  // The text of the file goes below the present one.
  await row.getByRole('button',{name:'Copy from AGENTS.md'}).click();
  await news.getByText('AGENTS.md stays in the folder').waitFor();
  assert.match(await text.inputValue(),/^Use pnpm\.\n\n# Website/);
  await shot(page,'copied');
  // A folded row keeps the edit.
  const edit = row.getByRole('button',{name:'Instructions',exact:true});
  await edit.click();
  await text.waitFor({state:'hidden'});
  await edit.press('Enter');
  assert.match(await text.inputValue(),/# Website/);
  await cancel.click();
  await page.setViewportSize({width:420,height:800});
  assert.ok(await row.evaluate(box => box.scrollWidth <= box.clientWidth));
  await shot(page,'narrow');
  await page.setViewportSize({width:1280,height:900});
  await app.getByRole('button',{name:'Add instructions'}).first().waitFor();
}
async function checkAll(page) {
  const app = appOf(page);
  await app.locator('#sections button',{hasText:'Instructions'}).click();
  const {text,save,changes} = fieldIn(app.locator('.settings-page'));
  assert.match(await text.inputValue(),/commit messages/);
  await text.fill('');
  await save.click();
  await changes.getByText('3 changes').waitFor();
  assert.equal(await text.inputValue(),'');
  await shot(page,'all');
  await page.keyboard.press('Escape');
}
async function checkAnswer(page) {
  const app = appOf(page),rows = app.locator('#chat .change-row').filter({hasText:'Changed the instructions'}),row = rows.filter({hasText:'Ask first.'});
  await app.locator('#projects .row').filter({has:page.locator('.name').getByText('Website',{exact:true})}).first().locator('.primary').click();
  // The chat has its former changes, so it hears the next one.
  await rows.first().waitFor();
  await write(page,'Development','Use pnpm.\nAsk first.\n');
  const {version,text} = await page.evaluate(() => window.runner.sampleInstructions.newest('Development'));
  assert.equal(text,'Use pnpm.\nAsk first.\n');
  await page.evaluate(version => window.runner.sampleInstructions.tellChat('Website',{place:'Development',version}),version);
  await row.locator('summary').first().press('Enter');
  await row.locator('.code-row.added').getByText('Ask first.').waitFor();
  await isEven(app);
  await shot(page,'answer');
  await row.getByRole('button',{name:'Undo'}).click();
  await app.locator('#chat .change-row').getByText('Instructions not changed').waitFor();
  const taken = app.locator('#chat .change-row').filter({hasText:'Instructions not changed'});
  await taken.getByRole('button',{name:'Do it again'}).press('Enter');
  await row.getByRole('button',{name:'Undo'}).waitFor();
  await row.getByRole('button',{name:'Show in Settings'}).click();
  await app.locator('.settings-page textarea:focus').waitFor();
}

(async () => {
  const browser = await chromium.launch(),page = await browser.newPage({viewport:{width:1280,height:900}});
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.stack ?? error.message));
  await page.goto(PROTOTYPE);
  await putGuideAway(page);
  await checkProject(page);
  await checkAll(page);
  await checkAnswer(page);
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The user edits the instructions of a project and of all projects, brings a former text back, and takes back what an agent changed.');
})();
