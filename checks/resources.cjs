// The tab Resources: all that the agent showed, named and asked in a chat, also in the part that is not loaded yet.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {readFileSync} = require('node:fs');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openView} = require('./lib/panel.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const uneven = require('./lib/gaps.cjs');

const SHOP = '/home/ada/shop',shots = process.env.SHOTS;
const timeOf = number => new Date(Date.UTC(2026,11,27,9,number)).toISOString();
const fill = Array.from({length:12},(_,number) => `Paragraph ${number}.`).join('\n\n');
const question = ['```question background','Which photo is better?','Context: src/shop.html','- ![The old one](old.png) | darker','- ![The new one](new.png) | lighter','```'].join('\n');
const LONG = 'docs/a-folder-with-a-long-name/another-folder-with-a-long-name/a-file-with-a-name-that-does-not-fit.md';
// The first message is some parts back. The same picture stands in two messages, once with the whole path.
const said = {
  1:`The first sketch.\n\n![Sketch](sketch.png)\n\n![Photo](new.png)\n\nThe idea is from [the old catalog](https://example.com/catalog). It has forty pages.`,
  20:`The price stands here:\n\n![The price](src/pay.js:2-3)\n\nSee [the plan](plan.md:3) and [the notes](${LONG}).\n\nRead [the guide](https://www.example.org/guide) first. A [mail](mailto:ada@example.com) and [a part](#part) are no resources.`,
  28:`Two photos.\n\n![Photo](${SHOP}/new.png)\n\n<img src="smile.png" alt="Smile" frame="none">\n\n${question}`
};
const talk = Array.from({length:30},(_,turn) => [
  {from_user:true,text:`Message ${turn}`,time:timeOf(2 * turn)},
  {from_user:false,text:[fill,...said[turn] ? [said[turn]] : [],fill].join('\n\n'),time:timeOf(2 * turn + 1)}
]).flat();

let failed;
(async () => {
  const picture = color => execFileSync('ffmpeg',['-v','error','-f','lavfi','-i',`color=${color}:size=320x200`,'-frames:v','1','-f','image2pipe','-c:v','png','-']);
  const disk = createDisk(SHOP,{'plan.md':'# Plan\n\nSell lamps.\n','src/pay.js':'// Pay\nconst price = 12;\nmodule.exports = price;\n','src/shop.html':'<h1>Lamps</h1>',
    [LONG]:'# Notes','sketch.png':picture('gray'),'old.png':picture('brown'),'new.png':picture('orange'),'smile.png':picture('yellow')});
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1500,height:950},reducedMotion:'reduce'}),errors = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror',error => errors.push(error.stack));
  const app = appOf(page),find = selector => app.locator(selector);
  const shot = async name => {if (shots) await page.screenshot({path:`${shots}/resources-${name}.png`})};
  failed = () => shot('failed');
  await openWithDisks(page,{disks:{'':disk},talks:{shop:talk,empty:[{from_user:true,text:'Hi',time:timeOf(0)},{from_user:false,text:'Hello.',time:timeOf(1)}]},part:10});
  await openChat(page,{title:'Empty',session:'empty',folder:SHOP});
  await find('#chat .reply').filter({hasText:'Hello.'}).first().waitFor();
  await openView(app,'Resources');
  const list = find('.ask-list');
  await list.getByText('Nothing yet.').waitFor();
  await shot('empty');
  // Without such files, Files has only the project.
  await openView(app,'Files');
  const tree = find('#docFiles .file-tree'),group = tree.locator('.tree-row').filter({hasText:'Artifacts'});
  await tree.getByText('plan.md').waitFor();
  // Longer than the time between two looks of Files.
  await page.waitForTimeout(2500);
  assert.equal(await group.count(),0,'a chat without files has no artifacts');

  await openChat(page,{title:'Shop',session:'shop',folder:SHOP});
  await find('#chat .ask').waitFor();
  assert.equal(await find('#chat').getByText('The first sketch.').count(),0,'the first part is not loaded');
  await openView(app,'Resources');
  const card = kind => list.locator('.ask-of-' + kind),rowsOf = async kind => (await card(kind).locator('.ask-found').allInnerTexts()).map(words => words.replace(/\s*\n\s*/g,' · ').trim());
  // The list reads the older parts, and the chat does not show them.
  await card('picture').getByText('sketch.png').waitFor();
  assert.equal(await find('#chat').getByText('The first sketch.').count(),0);
  assert.deepEqual(await list.locator('.fold-card>summary>.card-name').allTextContents(),['Questions','Pictures','Files','Quotes','Links']);
  assert.deepEqual(await rowsOf('question'),['Which photo is better? · Open']);
  // Each thing stands once, the newest first. A decoration is none.
  assert.deepEqual((await rowsOf('picture')).toSorted(),['new.png','old.png','sketch.png']);
  assert.equal((await rowsOf('picture')).at(-1),'sketch.png');
  assert.deepEqual(await rowsOf('file'),['shop.html · src','plan.md','a-file-with-a-name-that-does-not-fit.md · docs/a-folder-with-a-long-name/another-folder-with-a-long-name']);
  assert.deepEqual(await rowsOf('quote'),['pay.js · lines 2–3']);
  assert.deepEqual(await rowsOf('link'),['the guide · example.org','the old catalog · example.com']);
  await list.locator('.ask-of-picture img').nth(2).evaluate(image => image.decode());

  // No name makes the list wider, and nothing stands uneven.
  const fits = async () => {
    assert.equal(await list.evaluate(box => box.scrollWidth - box.clientWidth),0);
    assert.deepEqual((await find('body').evaluate(uneven)).problems,[]);
  };
  await fits();
  await shot('list');
  const paint = theme => Promise.all([page,app].map(place => place.locator('html').first().evaluate((root,theme) => {root.dataset.theme = theme},theme)));
  await paint('ink');
  await shot('list-dark');
  await paint('paper');
  await page.setViewportSize({width:620,height:950});
  await fits();
  await shot('list-narrow');
  await page.setViewportSize({width:1500,height:950});

  // Artifacts in Files has the same pictures and files, above the project.
  await openView(app,'Files');
  await group.waitFor();
  const inside = tree.locator('.tree-row[aria-level="2"]'),names = () => inside.locator('bdi').allInnerTexts();
  // In this width the tree lies over the file and closes after a choice.
  const showTree = async () => {if (!await tree.isVisible()) await find('#docFiles .files-toggle').click()};
  await inside.filter({hasText:'sketch.png'}).waitFor();
  assert.deepEqual((await names()).toSorted(),['a-file-with-a-name-that-does-not-fit.md','new.png','old.png','plan.md','shop.html','sketch.png']);
  assert.ok((await tree.locator('.tree-row').first().innerText()).includes('Artifacts'));
  await shot('artifacts');
  // A press opens the file and marks this row, not that of the project. A look at the disk keeps it.
  await inside.filter({hasText:'plan.md'}).click();
  await find('#docFiles .review-page:not([hidden])').getByText('Sell lamps.').waitFor();
  await page.waitForTimeout(2500);
  assert.deepEqual(await tree.locator('[aria-selected="true"]').evaluateAll(rows => rows.map(row => row.getAttribute('aria-level'))),['2']);
  await shot('artifacts-open');
  // A folded group stays folded, and the keys open it again.
  await showTree();
  await group.click();
  await page.waitForTimeout(2500);
  assert.equal(await inside.filter({visible:true}).count(),0);
  await group.focus();
  await page.keyboard.press('ArrowRight');
  await inside.filter({hasText:'plan.md',visible:true}).waitFor();
  await openView(app,'Resources');

  // The way to the place in the chat, also in a part that is not loaded.
  const isInChat = async element => {
    await element.waitFor();
    await page.waitForTimeout(500);
    const {y,height} = await element.boundingBox();
    assert.ok(y >= 0 && y + height <= 950,'the chat does not show the place');
  };
  const rowOf = (kind, words) => card(kind).locator('.ask-found',{hasText:words}),place = {name:'Show in the chat'};
  await rowOf('link','the guide').hover();
  await rowOf('link','the guide').getByRole('button',place).click();
  await isInChat(find('#chat a').filter({hasText:'the guide'}));
  await rowOf('picture','sketch.png').hover();
  await rowOf('picture','sketch.png').getByRole('button',place).click();
  await isInChat(find('#chat .reply-embed[data-path="sketch.png"]'));
  await shot('place');
  await card('question').getByRole('button',{name:/Which photo/}).click();
  await isInChat(find('#chat .ask').getByText('Which photo is better?'));

  // A press opens the file, by the keys too. Its comments go with the message until the user chooses the field of an answer.
  const goes = find('.ask-goes').filter({visible:true});
  await card('file').getByRole('button',{name:/^shop\.html/}).focus();
  await page.keyboard.press('Enter');
  await goes.getByText('Comments go with your next message').waitFor();
  await shot('file');
  await openView(app,'Resources');
  await card('picture').getByRole('button',{name:/sketch\.png/}).first().click();
  await goes.getByText('Comments go with your next message').waitFor();
  await openView(app,'Resources');
  await card('quote').getByRole('button',{name:/^pay\.js/}).click();
  await find('.ask-user-tab').filter({visible:true}).getByText('const price').waitFor();

  // The export of one card, and of all. The files in the archive have their paths of the project.
  await openView(app,'Resources');
  const choose = async (button, row) => {
    await list.getByRole('button',{name:button}).click();
    await find('.pop.show .pop-list').getByText(row,{exact:true}).click();
  };
  const save = async (button, row) => {
    const [download] = await Promise.all([page.waitForEvent('download'),choose(button,row)]);
    return {name:download.suggestedFilename(),bytes:readFileSync(await download.path())};
  };
  await list.getByRole('button',{name:'Export everything of this chat'}).click();
  await shot('export');
  await page.keyboard.press('Escape');
  const links = await save('Export links','Save as JSON');
  assert.equal(links.name,'links.json');
  assert.deepEqual(JSON.parse(links.bytes),[{title:'the guide',url:'https://www.example.org/guide',said:'Read the guide first.'},
    {title:'the old catalog',url:'https://example.com/catalog',said:'The idea is from the old catalog.'}]);
  await page.context().grantPermissions(['clipboard-read','clipboard-write']);
  const quotes = await save('Export quotes','Save as Markdown');
  assert.deepEqual([quotes.name,String(quotes.bytes)],['quotes.md','- src/pay.js:2-3\n']);
  for (const [row,text] of [['Copy as Markdown','- src/pay.js:2-3\n'],['Copy as JSON','[\n  {\n    "path": "src/pay.js",\n    "lines": [\n      2,\n      3\n    ]\n  }\n]\n']]) {
    await choose('Export quotes',row);
    await page.waitForFunction(async wanted => await navigator.clipboard.readText() === wanted,text);
  }
  disk.remove('old.png');
  const whole = await save('Export everything of this chat','Save the files as ZIP');
  await find('body').getByText('Saved resources.zip without 1 file that Circus cannot read').waitFor();
  assert.equal(whole.name,'resources.zip');
  const packed = execFileSync('python3',['-c','import io,sys,zipfile\nz=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read()))\nassert z.testzip() is None\nprint("\\n".join(z.namelist()))'],{input:whole.bytes,encoding:'utf8'}).trim().split('\n');
  assert.deepEqual(packed.toSorted(),[LONG,'new.png','plan.md','resources.json','resources.md','sketch.png','src/shop.html'].toSorted());
  assert.equal(await list.locator('.fold-card[open]').count(),5,'the button of a card does not fold it');

  // In a narrow window the way to the place shows the chat.
  await page.setViewportSize({width:620,height:950});
  await rowOf('link','the guide').getByRole('button',place).click();
  await isInChat(find('#chat a').filter({hasText:'the guide'}));
  await shot('place-narrow');
  await page.setViewportSize({width:1500,height:950});

  // A new answer changes the list while it is open.
  await openView(app,'Resources');
  await page.evaluate(() => say('shop','One more: [the shop](https://example.net/shop)'));
  await rowOf('link','the shop').waitFor();
  assert.equal((await rowsOf('link'))[0],'the shop · example.net');
  await openView(app,'Files');
  await showTree();
  // A new answer adds its files, also one outside of the project.
  assert.equal(await inside.filter({hasText:'report.pdf'}).count(),0);
  await page.evaluate(() => say('shop','See [the report](/tmp/report.pdf).'));
  await inside.filter({hasText:'report.pdf'}).waitFor();
  assert.deepEqual([(await names())[0],await inside.first().locator('small').innerText()],['report.pdf','/tmp']);
  await openView(app,'Resources');
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('Resources has all that the agent showed and named, and each row leads to it.');
})().catch(async error => {
  console.error(error);
  await failed?.();
  process.exit(1);
});
