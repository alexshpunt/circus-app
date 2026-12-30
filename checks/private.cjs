// The switch that makes a project private: its row in the menu, a project inside, the list of all windows and a new load.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {projectRow} = require('./lib/projects.cjs');
const {openNative,reloadNative} = require('./lib/native.cjs');
const {followOperations,checkOperations} = require('./lib/operations.cjs');

async function check(browser, native) {
  const page = await browser.newPage({viewport:{width:1280,height:1000}}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.stack ?? error.message));
  if (native) await openNative(page);
  else await page.goto(pathToFileURL('prototype.html').href+'#projects');
  const app = appOf(page),tree = app.locator('#projects'),menu = app.locator('.sidebar-menu.show');
  await tree.waitFor();
  await followOperations(page);
  const row = menu.getByRole('menuitem',{name:/^Private/});
  const open = name => projectRow(tree,name).click({button:'right'});
  const shows = async (name,value,isOff = false) => {
    await open(name);
    assert.deepEqual([await row.locator('.value').textContent(),await row.isDisabled()],[value,isOff],name);
    await page.keyboard.press('Escape');
  };
  // What Circus Core reads.
  const inList = () => page.evaluate(() => window.followed.rows().filter(({fields}) => fields.private).map(({fields}) => fields.name));
  try {
    for (const name of ['Product launch','Development']) await shows(name,'Off');
    await open('Product launch');
    await row.hover();
    const tip = page.locator('.tooltip');
    await tip.waitFor();
    const [box,words] = [await tip.boundingBox(),await tip.innerText()];
    assert.ok(words.length > 100 && box.x >= 0 && box.x + box.width <= 1280,'the tooltip tells the limits');
    if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/private-menu.png`});
    await row.click();
    await app.getByText('Agents outside Product launch cannot read it').first().waitFor({state:'attached'});
    assert.deepEqual(await inList(),['Product launch']);
    await checkOperations(page);
    await shows('Product launch','On');
    await shows('Development','On',true);
    await shows('Marketing','On',true);
    await open('Development');
    await row.hover({force:true});
    await tip.waitFor();
    assert.match(await tip.innerText(),/^Product launch is private/,'a row that is off says why');
    await page.keyboard.press('Escape');
    if (native) {
      await reloadNative(page);
      await tree.waitFor();
      await followOperations(page);
      await shows('Product launch','On');
    }
    // The keyboard turns it off again.
    await projectRow(tree,'Product launch').focus();
    await page.keyboard.press('Shift+F10');
    await menu.waitFor();
    for (let step = 0; step < 12 && !await row.evaluate(el => el.matches(':focus')); step++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    assert.deepEqual(await inList(),[]);
    await shows('Development','Off');
    await checkOperations(page);
    assert.deepEqual(errors,[]);
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const native of [false,true]) await check(browser,native);
    console.log('Private project: the row, a project inside, the list, a new load and the keyboard work');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
