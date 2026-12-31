// Files of a real chat: the tree and the files of its machine, with comments that survive changes and a restart.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {mkdtempSync,readFileSync,rmSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const {openView} = require('./lib/panel.cjs');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {reloadNative} = require('./lib/native.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');

const FOLDER = '/home/ada/shop', shots = process.env.SHOTS;
const REPLY = 'See [the payment](src/pay.js:12) and [the plan](README.md). It keeps [the receipts](README.md:9).';
const README = '# Shop\n\nPays for orders.\n\n## Notes\n\nRead [the notes](docs/notes.md) first.\n\nIt keeps every receipt.\n\n![The shop](media/photo.png)\n';
const code = names => names.map(name => `const ${name} = '${name}';`).join('\n') + '\n';
const LINES = Array.from({length:60},(_,index) => 'line' + (index + 1));

// One real file of each kind.
function media(seconds = 2) {
  const folder = mkdtempSync(join(tmpdir(),'files-disk-'));
  const make = (name,...options) => {
    execFileSync('ffmpeg',['-v','error',...options,join(folder,name)]);
    return readFileSync(join(folder,name));
  };
  const picture = (rate,seconds) => ['-f','lavfi','-i',`testsrc=size=320x240:rate=${rate}:duration=${seconds}`],tone = ['-f','lavfi','-i',`sine=frequency=440:duration=${seconds}`];
  try {
    return {
      'media/photo.png':make('photo.png',...picture(1,1),'-frames:v','1'),
      'media/film.webm':make('film.webm',...picture(10,seconds),...tone,'-c:v','libvpx','-c:a','libopus'),
      'media/moving.gif':make('moving.gif',...picture(5,2)),
      'media/tone.wav':make('tone.wav',...tone)
    };
  } finally {
    rmSync(folder,{recursive:true});
  }
}

// The chat that the window starts with has the files too, not only the chats that the user adds.
async function checkFirstChat(browser,disk,errors) {
  const page = await browser.newPage({viewport:{width:1600,height:900},reducedMotion:'reduce'}),at = selector => appOf(page).locator(selector);
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.stack));
  await openWithDisks(page,{disks:{'':disk},reply:REPLY,session:{title:'First',real:{session:'first'},state:{harness:'pi',folder:FOLDER}}});
  const popup = at('#docFiles .review-thread'),place = at('#docFiles .review-page:not([hidden]) [data-row="11"]');
  await at('#chat .reply a').filter({hasText:'the payment'}).click();
  await place.locator('.number').click();
  await popup.locator('[data-act=comment]').click();
  await popup.locator('textarea').fill('Why here?');
  await popup.locator('textarea').press('Enter');
  await popup.waitFor({state:'hidden'});
  await reloadNative(page);
  await at('#chat .reply a').filter({hasText:'the payment'}).click();
  await place.waitFor();
  assert.equal(await at('#docFiles .review-count').innerText(),'1');
  await page.close();
}

async function main() {
  const files = media();
  const disk = createDisk(FOLDER,{...files,'README.md':README,'docs/notes.md':'# Notes\n\nCall the bank. See [the last lines](../src/pay.js:55).\n','src/pay.js':code(LINES),
    'src/deep/inner/last.js':'let last;\n','bin/shop.pak':Buffer.from([1,0,2,0,3]),'locked.txt':'secret','long.log':'A line of a long log.\n'.repeat(250_000)});
  disk.refuse('locked.txt','Permission denied');
  const far = createDisk(FOLDER,{'README.md':'# Far shop\n','only-there.txt':'far\n'});
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1600,height:900},reducedMotion:'reduce'}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => {errors.push(error.stack);if (shots) console.log(error.stack)});
  page.on('console',message => {if (shots && message.type() === 'warning') console.log(message.text())});
  await openWithDisks(page,{disks:{'':disk,far},reply:REPLY});
  await openChat(page,{title:'Shop',session:'shop',folder:FOLDER});

  const app = appOf(page), at = selector => app.locator(selector), files$ = selector => at('#docFiles ' + selector);
  const shot = async name => {if (shots) await page.screenshot({path:`${shots}/disk-${name}.png`})};
  // A file of the answer stands in Artifacts too, above its row in the project.
  const row = name => files$('.tree-row').filter({has:page.locator(`bdi:text-is("${name}")`)}).last();
  const popup = files$('.review-thread'), count = files$('.review-count'), sheet = files$('.review-page:not([hidden])'), gone = files$('.gone-text');
  const notes = files$('.review-list .jump-note');
  const title = async () => (await files$('.file-path>span').innerText()).trim();
  const names = () => files$('.tree-row:visible bdi').allInnerTexts();
  const showTree = async () => {if (!await files$('.file-tree').isVisible()) await files$('.files-toggle').click()};
  const openFile = async path => {
    await showTree();
    await files$('.file-tree input').fill(path);
    await row(path.split('/').at(-1)).click();
    if (await files$('.file-tree').isVisible()) await files$('.file-tree input').fill('');
    assert.equal(await title(),path.split('/').at(-1));
  };
  const comment = async text => {
    await popup.waitFor();
    if (!await popup.locator('textarea').isVisible()) await popup.locator('[data-act=comment]').click();
    await popup.locator('textarea').fill(text);
    await popup.locator('textarea').press('Enter');
    await popup.waitFor({state:'hidden'});
  };
  const showNotes = async () => {if (!await files$('.review-list').isVisible()) await count.click()};
  const note = text => notes.filter({hasText:text});
  const line = number => sheet.locator(`[data-row="${number - 1}"]`);
  const marked = () => sheet.locator('.review-target,.review-current').evaluateAll(rows => rows.map(row => Number(row.dataset.row) + 1));

  // A press on a link opens the file at its line.
  await at('#chat .reply a').filter({hasText:'the payment'}).click();
  await line(12).waitFor();
  assert.equal(await title(),'pay.js');
  await page.setViewportSize({width:1600,height:400});
  await at('#chat .reply a').filter({hasText:'the payment'}).click();
  await page.waitForTimeout(200);
  assert.ok(await line(12).isVisible());
  await page.setViewportSize({width:1600,height:900});
  await shot('line');

  // The tree reads a folder when it opens.
  await showTree();
  await row('README.md').waitFor();
  assert.deepEqual((await names()).filter(name => !['pay.js','deep'].includes(name)),['Artifacts','README.md','bin','docs','media','src','locked.txt','long.log','README.md']);
  const looked = () => page.evaluate(() => asked.filter(({action}) => action === 'look').map(({path}) => path));
  assert.ok(!(await looked()).includes('docs'),'A closed folder is not read');
  await row('docs').click();
  await row('notes.md').waitFor();
  assert.ok((await looked()).includes('docs'));
  await files$('.file-tree input').fill('last');
  await row('last.js').waitFor();
  assert.deepEqual(await names(),['last.js']);
  assert.match(await row('last.js').innerText(),/src\/deep\/inner/);
  await shot('search');
  await files$('.file-tree input').fill('nothing like this');
  await files$('.tree-empty').getByText('No files match').waitFor();
  await files$('.file-tree input').fill('');
  // A new file comes by itself.
  disk.write('docs/new.md','# New\n');
  await showTree();
  await row('new.md').waitFor();

  // Comments on lines: one text moves, one goes away.
  await openFile('src/pay.js');
  await line(3).locator('.number').click();
  await comment('Why three?');
  await line(20).locator('.number').click();
  await comment('Why twenty?');
  disk.write('src/pay.js',code(['first','second',...LINES.filter(name => name !== 'line20')]));
  await sheet.getByText('const first').waitFor();
  assert.deepEqual(await marked(),[5]);
  await showNotes();
  await note('line3').getByText('line 5').waitFor();
  assert.equal(await note("line20").count(),1,'A comment without its text stays in the list');
  await note('line20').click();
  await popup.waitFor();
  assert.equal(await gone.innerText(),"const line20 = 'line20';");
  await shot('lost');
  await page.keyboard.press('Escape');
  await popup.waitFor({state:'hidden'});
  assert.ok(await gone.isHidden());
  // The lost comment has no place, so its old line is free.
  await line(20).locator('.number').click();
  await popup.waitFor();
  await popup.locator('[data-act=comment]').click();
  assert.equal(await popup.locator('textarea').inputValue(),'');
  await page.keyboard.press('Escape');
  await line(30).locator('code').click();
  // Its text comes back.
  disk.write('src/pay.js',code(LINES));
  await sheet.getByText('const first').waitFor({state:'detached'});
  assert.deepEqual(await marked(),[3,20]);

  // The change waits for the comment that the user writes.
  await line(7).locator('.number').click();
  await popup.locator('[data-act=comment]').click();
  await popup.locator('textarea').fill('Half a thou');
  disk.write('src/pay.js',code(['early',...LINES]));
  await page.waitForTimeout(2600);
  assert.equal(await popup.locator('textarea').inputValue(),'Half a thou');
  await popup.locator('textarea').fill('A whole thought');
  await popup.locator('textarea').press('Enter');
  await sheet.getByText('const early').waitFor();
  assert.deepEqual(await marked(),[4,8,21]);

  // A link to a line of a Markdown file goes to the block with this line.
  await page.setViewportSize({width:1600,height:400});
  await at('#chat .reply a').filter({hasText:'the receipts'}).click();
  const receipts = sheet.getByText('It keeps every receipt.');
  await receipts.waitFor();
  await page.waitForFunction(element => element.getAnimations().length,await receipts.elementHandle());
  const block = await receipts.boundingBox(),view = await sheet.boundingBox();
  assert.ok(block.y >= view.y && block.y + block.height <= view.y + view.height,'The block of the line is in view');
  await page.setViewportSize({width:1600,height:900});

  // Markdown with its pictures and links, and a comment on a paragraph that moves.
  await openFile('README.md');
  await sheet.locator('.md img').click({trial:true});
  assert.equal(await sheet.locator('.md img').evaluate(image => image.naturalWidth),320);
  await files$('.inspect').click();
  await sheet.getByText('It keeps every receipt.').click();
  await comment('For how long?');
  disk.write('README.md',README.replace('Pays for orders.','Pays for orders.\n\nAnd for returns.'));
  await sheet.getByText('And for returns.').waitFor();
  assert.deepEqual(await sheet.locator('.review-target').allInnerTexts(),['It keeps every receipt.']);
  await shot('markdown');
  await sheet.getByText('the notes').click();
  await sheet.getByText('Call the bank.').waitFor();
  assert.equal(await title(),'notes.md');
  await sheet.getByText('the last lines').click();
  await line(55).waitFor();
  await page.waitForFunction(row => row.getAnimations().length,await line(55).elementHandle());

  // Pictures and films have marks, a sound has parts.
  const mark = async (target,x,y) => {
    await target.waitFor();
    const box = await target.boundingBox();
    await page.mouse.click(box.x + box.width * x,box.y + box.height * y);
  };
  await openFile('media/photo.png');
  await mark(files$('.picture-frame:visible img').first(),.5,.5);
  await comment('Too bright');
  await shot('picture');
  const canvas = files$('.picture-frame canvas:visible'), bar = files$('.film-bar:visible');
  const colors = () => canvas.evaluate(canvas => new Set(canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data).size);
  const shows = async () => {
    for (let left = 40; left && await colors() < 3; left--) await page.waitForTimeout(100);
    assert.ok(await colors() > 2,'The film shows a picture');
  };
  // A busy window skips frames of a film that plays, but the film still has each of them.
  await page.evaluate(() => {window.busy = setInterval(() => {for (const end = performance.now() + 250; performance.now() < end;);},10)});
  await openFile('media/film.webm');
  await bar.waitFor();
  await page.evaluate(() => clearInterval(busy));
  await shows();
  assert.match(await bar.locator('.film-frame').innerText(),/^1 \/ 20$/);
  await bar.locator('input').fill('9');
  await page.waitForTimeout(400);
  await mark(canvas,.5,.5);
  await comment('Stop here');
  await shot('film');
  const edge = async (selector,side) => {const {x,width} = await bar.locator(selector).boundingBox();return side === 'left' ? x : x + width};
  assert.ok(await edge('.film-rate','left') - await edge('.film-frame','right') >= 6,'The frame number has room');
  const frame = async () => Number(await bar.locator('.film-frame b').textContent());
  await bar.locator('input').fill('0');
  const started = Date.now();
  await bar.locator('[data-run=toggle]').click();
  // The page itself presses Pause. On a loaded machine a press from here can come after the end of the film and start it again.
  const stopped = await bar.evaluate(bar => new Promise(done => {
    requestAnimationFrame(function look() {
      const shown = Number(bar.querySelector('.film-frame b').textContent);
      if (shown <= 4) return requestAnimationFrame(look);
      bar.querySelector('[data-run=toggle]').click();
      done(shown);
    });
  }));
  // The film has 10 frames in a second. A loaded machine can show them later, but never sooner.
  assert.ok(stopped <= (Date.now() - started) / 100 + 3,`Frame ${stopped} after ${Date.now() - started} ms`);
  await page.waitForTimeout(500);
  assert.equal(await frame(),stopped,'The film stands still');
  await openFile('media/moving.gif');
  await bar.waitFor();
  await shows();
  assert.match(await bar.locator('.film-frame').innerText(),/^1 \/ 10$/);
  await openFile('media/tone.wav');
  const sound = files$('.sound-bar:visible');
  await sound.waitFor();
  await shot('sound');

  // A film and a sound that changed on the disk load again, and the comment stays at its moment.
  const length = async () => (await sound.innerText()).replace(/\s+/g,' '),short = await length(),longer = media(3);
  disk.write('media/tone.wav',longer['media/tone.wav']);
  for (const end = Date.now() + 8000; await length() === short;) assert.ok(Date.now() < end,'The sound stays the old one: ' + short);
  await openFile('media/film.webm');
  await bar.waitFor();
  disk.write('media/film.webm',longer['media/film.webm']);
  await bar.locator('.film-frame').filter({hasText:/\/ 30$/}).waitFor();
  await shows();
  await bar.locator('input').fill('9');
  await files$('.picture-pin:visible').waitFor();
  await openFile('README.md');
  const shown = sheet.locator('.md img[src^=blob]'),old = await shown.getAttribute('src');
  disk.write('media/photo.png',Buffer.concat([longer['media/photo.png'],Buffer.from('new')]));
  for (const end = Date.now() + 8000; await shown.getAttribute('src').catch(() => old) === old;) assert.ok(Date.now() < end,'The text keeps the old picture');

  // A picture that the agent broke has no tools for drawing any more.
  await openFile('media/photo.png');
  await files$('.picture-bar').waitFor();
  disk.write('media/photo.png',Buffer.from('broken'));
  await sheet.getByRole('heading',{name:'photo.png'}).waitFor();
  await files$('.picture-bar').waitFor({state:'hidden'});
  disk.write('media/photo.png',longer['media/photo.png']);

  // A file without a view says what it is and takes comments.
  await openFile('bin/shop.pak');
  await sheet.getByText('Circus has no view for PAK files.').waitFor();
  await sheet.getByRole('button',{name:'Open in another program…'}).click();
  await at('.pop.show').waitFor();
  await page.keyboard.press('Escape');
  await files$('.inspect').click();
  await sheet.getByRole('heading',{name:'shop.pak'}).click();
  await comment('What is this?');
  await shot('unknown');

  // A file that the machine cannot read, and one that is too long.
  await openFile('locked.txt');
  await sheet.getByText('Permission denied').waitFor();
  await page.evaluate(() => {
    window.blocks = [];
    new PerformanceObserver(list => blocks.push(...list.getEntries().map(({duration}) => duration))).observe({entryTypes:['longtask']});
  });
  const opened = Date.now();
  await openFile('long.log');
  await sheet.getByText('This is the start of the file. All of it is 5.2 MB.').waitFor({timeout:20_000});
  console.log(`A text of 2 MB opened in ${Date.now() - opened} ms. The window waited ${Math.max(0,...await page.evaluate(() => blocks))} ms at most.`);
  disk.remove('locked.txt');
  await openFile('src/pay.js');
  await line(1).waitFor();

  // After a restart the comments wait, and each file finds the places of its own.
  const before = await count.innerText();
  assert.equal(before,'7');
  await reloadNative(page);
  await at('#chat .reply').first().waitFor();
  if (!await at('#docFiles').isVisible()) await openView(app,'Files');
  assert.equal(await count.innerText(),before);
  disk.write('src/pay.js',code(['later','early',...LINES]));
  // An open comment holds the old lines, so the new ones come first.
  await line(1).filter({hasText:'later'}).waitFor();
  await showNotes();
  await note('line3').click();
  await popup.waitFor();
  assert.deepEqual(await marked(),[5,9,22]);
  assert.equal(await popup.locator('textarea').inputValue(),'Why three?');
  await page.keyboard.press('Escape');
  await note('Stop here').click();
  await popup.waitFor();
  assert.equal(await frame(),10);
  await shot('restored');
  await page.keyboard.press('Escape');

  // The message names the places as they are now and has the pictures.
  await at('#input').press('Enter');
  const message = at('#chat .u-wrap .bubble').last();
  await message.getByText('Why three?').waitFor();
  const sent = await message.innerText();
  for (const place of ['src/pay.js · line 5','src/pay.js · line 9','src/pay.js · line 22','README.md · Notes','bin/shop.pak']) assert.ok(sent.includes(place),`${place}\n${sent}`);
  assert.equal(await message.locator('img').count(),2);
  await shot('sent');

  // The same path on another machine is another file. No program here can open it.
  await openChat(page,{title:'Far',session:'far',folder:FOLDER,machine:'far'});
  await app.locator('#paneTitle').filter({hasText:'Far'}).waitFor();
  await at('#chat .reply a').filter({hasText:'the plan'}).click();
  await sheet.getByRole('heading',{name:'Far shop'}).waitFor();
  assert.ok(await files$('.open-with').isHidden());
  await showTree();
  await row('only-there.txt').waitFor();
  assert.equal(await count.innerText(),'0');
  await shot('far');
  await checkFirstChat(browser,disk,errors);

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('Files shows the files of the machine of a chat, and their comments follow the text.');
}
main().catch(error => {console.error(error);process.exit(1)});
