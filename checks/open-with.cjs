// Open a file or the project in another program: the button, the menu, the choice of programs and the double click.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative} = require('./lib/native.cjs');
const {openView,openFile} = require('./lib/panel.cjs');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1600,height:900}}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  await openNative(page);
  const app = appOf(page),at = selector => app.locator(selector);
  const plate = at('#docFiles .open-with'),[main,more] = [plate.locator('button').first(),plate.locator('button').last()];
  const menu = at('.pop.show'),rows = menu.locator('.pop-row .name');
  const pick = async (name,last) => {
    const row = menu.locator('.pop-row').filter({hasText:name});
    await (last ? row.last() : row.first()).click();
  };
  const says = async words => {
    await at('#toast').getByText(words,{exact:true}).waitFor({state:'attached'});
    await at('#toast').evaluate(toast => {toast.textContent = ''});
  };
  const title = () => main.getAttribute('title');

  await at('#projects').getByTitle(/^Open Backend( · |$)/).click();
  await at('#chat .bubble').first().waitFor();
  await openView(app,'Files');
  // Without a file the button is for the project.
  assert.equal(await title(),'Open api in VS Code');
  await main.click();
  await says('Prototype: VS Code opens api');

  // The cell of the menu is narrow, and its chevron is in the center.
  const off = await more.evaluate(cell => {
    const box = cell.getBoundingClientRect(),sign = cell.querySelector('.chevron > i').getBoundingClientRect();
    return [sign.x + sign.width / 2 - box.x - box.width / 2,sign.y + sign.height / 2 - box.y - box.height / 2];
  });
  assert.ok(off.every(value => Math.abs(value) < .3),'The chevron is off the center: ' + off);

  await openFile(app,'package.json');
  assert.equal(await title(),'Open package.json in VS Code');
  await more.click();
  assert.deepEqual(await rows.allInnerTexts(),
    ['VS Code','Cursor','Zed','Default app','Show in File Explorer','Copy path','VS Code','File Explorer','Choose apps…']);
  const {drawings,change} = require('./lib/theme-contrast.cjs');
  const editors = menu.locator('.pop-row').filter({hasText:/VS Code|Cursor|Zed/}).locator('.ico > svg');
  await drawings(editors,'Circus',3);
  await change(page,{style:'Minimal',mode:'Dark',icons:'Line'});
  await app.locator('html[data-style=Minimal]').waitFor();
  await drawings(editors,'Line',3);
  await pick('Zed');
  await says('Prototype: Zed opens package.json');
  assert.equal(await title(),'Open package.json in Zed','The button keeps the last choice');
  await drawings(main.locator('.ico > svg'),'Line');
  await change(page,null);
  await more.click();
  await pick('Show in File Explorer');
  await says('Prototype: File Explorer shows package.json');
  assert.equal(await title(),'Open package.json in Zed','Explorer is no choice for the button');
  await more.click();
  await pick('File Explorer',true);
  await says('Prototype: File Explorer opens api');

  // The menu has only the chosen programs, and any other one can come from the disk.
  await more.click();
  await pick('Choose apps…');
  await pick('Zed');
  assert.ok(await menu.isVisible(),'The list stays open');
  assert.equal(await title(),'Open package.json in VS Code','A hidden app is not on the button');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'),pick('Add app…')]);
  await chooser.setFiles({name:'sublime_text.exe',mimeType:'application/octet-stream',buffer:Buffer.from('')});
  await menu.getByText('Sublime text',{exact:true}).waitFor();
  assert.deepEqual((await rows.allInnerTexts()).slice(0,4),['VS Code','Cursor','Sublime text','Default app']);
  await pick('Sublime text');
  await says('Prototype: Sublime text opens package.json');

  // Another chat has the same programs. A document opens in its own app, not in an editor.
  await at('#projects').getByTitle('Open Website',{exact:true}).click();
  await at('#chat .pricing-links, #chat .bubble').first().waitFor();
  await openView(app,'Files');
  await openFile(app,'docs');
  await openFile(app,'provider-agreement.docx');
  assert.equal(await title(),'Open provider-agreement.docx in the default app');
  await more.click();
  assert.ok((await rows.allInnerTexts()).includes('Sublime text'));
  await page.keyboard.press('Escape');

  // The right button on a row: a file and a folder. The page does not change.
  const tree = at('#docFiles .file-tree'),row = name => tree.locator('.tree-row').getByText(name,{exact:true});
  const showTree = async () => {if (!await tree.isVisible()) await at('#docFiles .files-toggle').click()};
  await showTree();
  // The menu opens at the pointer. Without room below, it opens up from the pointer, and without room beside it, at the edge.
  const press = async (name,dx) => {
    const box = await row(name).boundingBox(),x = Math.round(box.x + dx),y = Math.round(box.y + box.height / 2);
    await page.mouse.click(x,y,{button:'right'});
    const place = await menu.boundingBox();
    const edge = page.viewportSize().width - place.x - place.width;
    assert.ok(edge >= 0,'The menu is in the window');
    return {left:edge <= 12 && place.x < x ? 0 : Math.round(place.x - x),top:Math.round(place.y - y),bottom:Math.round(place.y + place.height - y)};
  };
  const near = (value,name) => assert.ok(Math.abs(value) <= 1,name + ': ' + value);
  let place = await press('Brief.md',30);
  near(place.left,'left');
  near(place.top,'top');
  assert.equal(await menu.locator('.pop-head').first().innerText(),'Brief.md');
  if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/open-with-point.png`});
  await page.keyboard.press('Escape');
  await showTree();
  place = await press('README.md',50);
  near(place.left,'left at the bottom');
  near(place.bottom,'bottom at the bottom');
  await page.keyboard.press('Escape');
  assert.match(await at('#docFiles .file-path>span').innerText(),/provider-agreement/);
  await showTree();
  await row('docs').click({button:'right'});
  assert.deepEqual(await rows.allInnerTexts(),['VS Code','Cursor','Sublime text','File Explorer','Copy path','Choose apps…']);
  await page.keyboard.press('Escape');

  // A double click opens the default app. In a narrow panel the tree is gone at the second press,
  // and the page below must not take it. A slow second click is no double click.
  await showTree();
  assert.equal(await at('#docFiles.tree-beside').count(),0,'The panel is narrow');
  await row('README.md').dblclick();
  await says('Prototype: the default app opens README.md');
  assert.match(await at('#docFiles .file-path>span').innerText(),/README/);
  assert.equal(await at('.review-thread:visible').count(),0);
  assert.equal(await at('#docFiles').evaluate(() => String(getSelection())),'');
  if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/open-with.png`});
  await at('#expandPanel').click();
  await at('#docFiles.tree-beside').waitFor();
  await row('package.json').dblclick();
  await says('Prototype: the default app opens package.json');
  await row('README.md').click();
  await page.waitForTimeout(700);
  await row('README.md').click();
  assert.equal(await at('#toast').textContent(),'');

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('Files, folders and the project open in the chosen program, and a double click opens the default app.');
})().catch(error => {console.error(error);process.exit(1)});
