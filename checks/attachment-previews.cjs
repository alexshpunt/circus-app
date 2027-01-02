// The files of a draft with their previews: the tiles on the shelf and in the text, the large preview, its keys and the cross.
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const FOLDER = '/home/ada/shop';
const FILM = /const film = \(\) => fromBase64\('([^']+)/.exec(readFileSync(require.resolve('../src/states/side-panel.js'),'utf8'))[1];
const base64 = text => Buffer.from(text).toString('base64');
const PAGE = '<body style="margin:0;background:#fbe9d0"><h1>Winter menu</h1><script>document.body.append("The script ran")</script></body>';

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1300,height:800}}),errors = [];
  page.setDefaultTimeout(40_000);
  page.on('pageerror',error => errors.push(error.message));
  await openWithDisks(page,{disks:{'':createDisk(FOLDER,{})},talks:{talk:[{from_user:true,text:'Hello'},{from_user:false,text:'Hi'}]}});
  await openChat(page,{title:'Talk',session:'talk',folder:FOLDER});
  const app = appOf(page),at = selector => app.locator(selector),shot = async name => {if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/attachment-previews-${name}.png`})};
  await at('#chat .reply').first().waitFor();
  const drop = files => at('#composer').evaluate((target,files) => {
    const data = new DataTransfer();
    for (const [name,type,content] of files) data.items.add(new File([Uint8Array.from(atob(content),letter => letter.charCodeAt(0))],name,{type}));
    target.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:data}));
  },files);

  await drop([['20270102-0809.webm','video/webm',FILM],['plan.md','','' + base64('# Plan\n\n[Prices](prices.md) and [the baker](https://example.com)')],['menu.html','text/html',base64(PAGE)],
    // Windows takes TypeScript for a film.
    ['price.ts','video/vnd.dlna.mpeg-tts',base64('export const price = 4;')],['site.zip','application/zip',base64('PK\0\u0001')],['broken.mp4','video/mp4',base64('no film')]]);
  await at('#shelf .film-sign').getByText('0:02').waitFor();
  await at('#shelf .document-tile[title="Preview plan.md"] h1').waitFor();
  await at('#shelf .document-tile[title="Preview price.ts"] .code-row').waitFor();
  await at('#shelf .document-tile[title="Preview menu.html"] img').waitFor();
  assert.equal(await at('.page-studio').count(),0,'the page of the miniature still runs');
  await at('#shelf .resource').nth(1).waitFor();
  assert.deepEqual(await at('#shelf .resource .filename>span').allInnerTexts(),['site.zip','broken.mp4'],'a file without a preview has only its name');
  await shot('shelf');

  const large = at('#imageViewer'),title = large.locator('header>span');
  await at('#shelf .film-tile').click();
  await large.locator('video').waitFor();
  assert.ok(await large.locator('video').evaluate(film => document.activeElement === film),'the keys do not go to the film');
  await page.keyboard.press('ArrowRight');
  assert.equal(await title.innerText(),'20270102-0809.webm','an arrow key in the film leaves it');
  await large.locator('.next').click();
  await large.locator('.file-sheet h1').waitFor();
  assert.equal(await large.locator('video').count(),0,'the film goes on behind the text');
  assert.deepEqual(await large.locator('.file-sheet a').evaluateAll(links => links.map(link => link.getAttribute('href'))),[null,'https://example.com']);
  await page.keyboard.press('ArrowRight');
  await large.frameLocator('iframe').getByText('The script ran').waitFor();
  await shot('page');
  await large.locator('.close-preview').click();
  await large.waitFor({state:'hidden'});
  assert.equal(await large.locator('iframe').count(),0,'the page runs on after the preview');

  // The keyboard opens a tile and comes back to it.
  await at('#shelf .document-tile').first().press('Enter');
  await large.locator('.file-sheet h1').waitFor();
  await page.keyboard.press('Escape');
  await large.waitFor({state:'hidden'});
  assert.ok(await at('#shelf .document-tile').first().evaluate(tile => document.activeElement === tile),'the focus is lost');

  // In a draft of several lines the same tiles stand in the text, and a press keeps the cursor.
  await at('#input').fill('one\ntwo');
  await at('#rich [title="Preview 20270102-0809.webm"]').click();
  await large.locator('video').waitFor();
  await page.keyboard.press('Escape');
  await page.keyboard.type(' more');
  assert.match(await at('#input').inputValue(),/two more/);
  const sight = at('#rich .document-tile[title="Preview menu.html"] .file-sight');
  assert.ok(await sight.evaluate(box => box.querySelector('img').getBoundingClientRect().top - box.getBoundingClientRect().top < 1),'the picture of the page does not fill its tile');
  await shot('text');
  await at('#rich .inline-file').first().hover();
  await at('#rich .remove-image').first().click();
  assert.equal(await at('#rich [title="Preview 20270102-0809.webm"]').count(),0);
  await page.keyboard.press('Control+z');
  await at('#rich [title="Preview 20270102-0809.webm"]').waitFor();
  await at('#expandDraft').click();
  await at('#rich .large-file video').first().waitFor();
  assert.ok(!await at('#rich [title="Preview 20270102-0809.webm"]').isVisible(),'the expanded draft shows the film twice');
  await shot('expanded');
  assert.deepEqual(errors,[]);
  await browser.close();
})().catch(error => {
  console.error(error);
  process.exit(1);
});
