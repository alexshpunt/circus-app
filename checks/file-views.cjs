// Files in extensions: one adds a kind of file, shows files with comments in its own tab, and collects comments for an
// answer of its own. Comments for the message move between its tab and Files.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {openView} = require('./lib/panel.cjs');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {reloadNative} = require('./lib/native.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');

const FOLDER = '/home/ada/shop',shots = process.env.SHOTS;
const README = '# Shop\n\nPays for orders.\n\nIt keeps every receipt.\n';
const PRICES = 'plan,price\nStart,9\nTeam,29\n';

let failed;
// Runs in the page of the chat.
const DESK = `export default function (circus) {
  const comments = circus.addComments(),tab = circus.addTab({name:'Desk',icon:'file',open});
  let answer,views;
  circus.addFileKind({
    matches:path => path.endsWith('.csv'),parts:'td',
    async draw(box,{blob}) {
      const lines = (await blob.text()).trim().split('\\n').map(line => line.split(','));
      if (lines[0][0] === 'broken') throw new Error('No table in this file');
      box.innerHTML = '<table class="desk-table">' + lines.map((cells,row) => '<tr>' + cells.map((cell,column) =>
        '<td data-scope="' + 'ABC'[column] + (row + 1) + '">' + cell + '</td>').join('') + '</tr>').join('') + '</table>';
    }
  });
  function paint() {
    circus.draft.set({marks:answer.marks()});
    tab.box.querySelector('.desk-list').textContent = answer.marks().map(({comment}) => comment).join(', ') || 'Nothing';
  }
  function open() {
    tab.open();
    if (views) return;
    tab.box.innerHTML = '<p><button>To the answer</button> <button>To the message</button> <button>Send answer</button> <span class="desk-list"></span></p>' +
      '<div class="desk-answer" style="height:360px;display:flex"></div><div class="desk-message" style="height:360px;display:flex"></div>';
    answer = comments.createTarget({name:'answer',marks:circus.draft.get()?.marks,changed:paint,send:mark => circus.chat.write(answer.text([mark]))});
    const box = name => tab.box.querySelector(name),bring = () => tab.open();
    views = [comments.addFiles({box:box('.desk-answer'),into:answer,bring}),comments.addFiles({box:box('.desk-message'),bring})];
    const [first,second,send] = tab.box.querySelectorAll('button');
    first.onclick = () => views[0].open(first.value || 'README.md');
    second.onclick = () => views[1].open('README.md');
    send.onclick = async () => {
      await circus.chat.write(answer.text());
      answer.sent();
    };
    paint();
  }
}`;

(async () => {
  const photo = execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','testsrc=size=320x240','-frames:v','1','-f','image2pipe','-c:v','png','-']);
  const disk = createDisk(FOLDER,{'README.md':README,'prices.csv':PRICES,'photo.png':photo});
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1600,height:1000},reducedMotion:'reduce'}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => {errors.push(error.stack);if (shots) console.log(error.stack)});
  await openWithDisks(page,{disks:{'':disk},reply:'See [the prices](prices.csv).',extensions:{desk:DESK}});
  await openChat(page,{title:'Shop',session:'shop',folder:FOLDER});

  const app = appOf(page),at = selector => app.locator(selector);
  const shot = async name => {if (shots) await page.screenshot({path:`${shots}/views-${name}.png`})};
  failed = async () => {if (shots) await page.screenshot({path:`${shots}/failed.png`})};
  const files = at('#docFiles'),answer = at('.desk-answer'),message = at('.desk-message'),list = at('.desk-list'),draft = at('.annotations');
  const desk = name => at('#docExtension-desk').getByRole('button',{name,exact:true});
  const popup = view => view.locator('.review-thread'),count = view => view.locator('.review-count');
  // Selects words as the user does.
  async function select(view,words) {
    const block = view.locator('.review-page:not([hidden])').getByText(words).first();
    await block.click({clickCount:3});
    await popup(view).waitFor();
  }
  async function comment(view,words,save = true) {
    const box = popup(view);
    await box.waitFor();
    if (!await box.locator('textarea').isVisible()) await box.locator('[data-act=comment]').click();
    await box.locator('textarea').fill(words);
    if (!save) return;
    await box.locator('textarea').press('Enter');
    await box.waitFor({state:'hidden'});
  }

  // The kind of the extension works in Files: a cell takes a comment and keeps it when its row moves.
  await at('#chat .reply a').filter({hasText:'the prices'}).click();
  await files.locator('.desk-table').waitFor();
  await files.locator('.inspect').click();
  await files.locator('td',{hasText:'29'}).click();
  await comment(files,'Too much');
  await count(files).click();
  const row = files.locator('.review-list .jump-note');
  assert.match(await row.innerText(),/prices\.csv · B3/);
  disk.write('prices.csv',PRICES.replace('Team','Pair,19\nTeam'));
  await files.locator('td',{hasText:'19'}).waitFor();
  await files.locator('td[data-scope=B4].review-target').waitFor();
  await shot('kind');

  // Comments in the tab of the extension go into its answer. The message does not get them.
  await openView(app,'Desk');
  assert.ok(await answer.locator('.draw-view').isHidden(),'Nothing to draw on yet');
  await desk('To the answer').click();
  await select(answer,'It keeps every receipt.');
  assert.equal(await popup(answer).getByRole('button',{name:'Quote'}).count(),0,'A quote would go into the message');
  await comment(answer,'For how long?',false);
  assert.ok(await popup(answer).getByRole('button',{name:'Add to answer'}).isVisible());
  assert.ok(await popup(answer).getByRole('button',{name:'Send now'}).isVisible());
  assert.ok(await popup(answer).getByRole('button',{name:'Ask agent'}).isHidden());
  await shot('answer');
  await popup(answer).getByRole('button',{name:'Add to answer'}).click();
  await list.filter({hasText:'For how long?'}).waitFor();
  await count(answer).click();
  assert.match(await answer.locator('.review-list .jump-note').innerText(),/In answer/);
  await count(answer).click();
  assert.equal(await draft.innerText(),'1 annotation');

  // A picture in the answer, and a comment that goes at once.
  await desk('To the answer').evaluate(button => {button.value = 'photo.png'});
  await desk('To the answer').click();
  await answer.locator('.picture-frame img').click({position:{x:60,y:60}});
  await comment(answer,'Wrong color');
  await list.filter({hasText:'For how long?, Wrong color'}).waitFor();
  await answer.locator('.picture-frame img').click({position:{x:160,y:120}});
  await comment(answer,'This one now',false);
  await popup(answer).getByRole('button',{name:'Send now'}).click();
  const last = at('#chat .u-wrap .bubble').last();
  await last.getByText('This one now').waitFor();
  assert.equal(await last.locator('img').count(),1);
  assert.equal(await list.innerText(),'For how long?, Wrong color');

  // A comment for the message is in the view that shows its file last.
  await desk('To the message').click();
  await select(message,'Pays for orders.');
  await comment(message,'Which ones?');
  await draft.filter({hasText:'2 annotations'}).waitFor();
  assert.equal(await count(message).innerText(),'1');
  assert.equal(await list.innerText(),'For how long?, Wrong color');
  await draft.getByRole('button').first().click();
  await draft.locator('.jump-note',{hasText:'Which ones?'}).click();
  await popup(message).waitFor();
  await page.keyboard.press('Escape');

  // After a restart the message and the answer have their comments. Files has those of the message.
  await page.waitForTimeout(600);
  await reloadNative(page);
  await at('#chat .reply').first().waitFor();
  await openView(app,'Desk');
  await list.filter({hasText:'For how long?, Wrong color'}).waitFor();
  await draft.getByRole('button').first().click();
  await draft.locator('.jump-note',{hasText:'Which ones?'}).click();
  await popup(files).waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await count(files).innerText(),'2');
  await openView(app,'Desk');
  await desk('To the message').click();
  await message.getByRole('paragraph').filter({hasText:'Pays for orders.'}).waitFor();
  assert.equal(await message.locator('.review-file').innerText(),'README.md');
  await count(message).filter({hasText:'1'}).waitFor();
  await desk('To the answer').click();
  await answer.getByRole('paragraph').filter({hasText:'It keeps every receipt.'}).waitFor();
  assert.equal(await count(answer).innerText(),'2');
  await desk('Send answer').click();
  await last.getByText('For how long?').waitFor();
  await last.getByText('Wrong color').waitFor();
  assert.equal(await last.locator('img').count(),1);
  await list.filter({hasText:/^Nothing$/}).waitFor();
  await draft.filter({hasText:'2 annotations'}).waitFor();
  await shot('sent');

  // Without the extension its files are ordinary ones, and no comment is gone.
  assert.deepEqual(errors,[]);
  const picture = await answer.locator('.picture-frame img').getAttribute('src');
  const isHeld = () => at('body').evaluate((_,url) => fetch(url).then(() => true,() => false),picture);
  assert.ok(await isHeld());
  disk.write('prices.csv','broken\n');
  await at('#chat .reply a').filter({hasText:'the prices'}).click();
  await at('.extension-error').filter({hasText:'No table in this file'}).waitFor();
  await files.locator('.review-page:not([hidden])').getByText('broken').waitFor();
  assert.equal(await files.locator('.desk-table').count(),0);
  assert.equal(await message.count(),0);
  assert.ok(!await isHeld(),'The browser keeps the picture of a view that is gone');
  await draft.locator('.jump-note',{hasText:'Which ones?'}).click();
  await popup(files).waitFor();
  await shot('without');

  await browser.close();
  console.log('An extension adds a kind of file, shows files with comments, and collects comments for its own answer.');
})().catch(async error => {
  console.error(error);
  await failed?.();
  process.exit(1);
});
