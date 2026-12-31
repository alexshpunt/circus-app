// Drawing on any view of the side panel: one picture for all marks on a screen, and what happens when the content changes.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative} = require('./lib/native.cjs');
const {openView} = require('./lib/panel.cjs');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1600,height:900}}),errors = [];
  page.on('pageerror',error => errors.push(error.message));
  await openNative(page);
  const app = appOf(page),at = selector => app.locator(selector);
  const shot = async name => {if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/snapshots-${name}.png`})};
  const menu = at('.review-thread:visible'),layers = at('.snapshot:visible');
  // One stroke or, without `to`, a click. The places are fractions of the view.
  const draw = async (view,from,to) => {
    const box = await at(view).boundingBox(),point = ([x,y]) => [box.x + box.width * x,box.y + box.height * y];
    await page.mouse.move(...point(from));
    await page.mouse.down();
    if (to) await page.mouse.move(...point(to),{steps:4});
    await page.mouse.up();
    await menu.waitFor();
  };
  const done = async () => {await page.keyboard.press('Escape');await menu.waitFor({state:'hidden'})};
  const comment = async text => {
    await page.keyboard.press('Enter');
    await page.keyboard.type(text);
    await menu.getByRole('button',{name:'Add annotation'}).click();
    await menu.waitFor({state:'hidden'});
  };
  await at('#projects').getByTitle('Open Backend',{exact:true}).click();
  await at('#chat .bubble').first().waitFor();

  // All marks on one screen share its picture, also after a small scroll. A drawing past its edge gets a new one.
  await openView(app,'Changes');
  const diff = '.diff-page';
  assert.ok(await at('#docChanges .picture-bar').isHidden());
  const draws = () => at('#docChanges .draw-view').getAttribute('aria-label');
  const place = await at(diff).boundingBox();
  await at('#docChanges .draw-view').click();
  // The tools are a bar of their own over the top of the view, and nothing moves for them.
  assert.deepEqual(await at(diff).boundingBox(),place);
  const [head,tools] = await Promise.all(['.review-bar:first-child','.picture-bar'].map(bar => at('#docChanges ' + bar).boundingBox()));
  assert.ok(Math.abs(tools.y - head.y - head.height) < 2 && tools.width >= place.width - 1,'The tools are not a second bar');
  // The tools have a pen. The button that opened them is a cross, so there are never two pens.
  assert.equal(await draws(),'Stop drawing');
  assert.equal(await at('#docChanges .draw-view svg:visible').count(),1);
  await shot('tools');
  await page.keyboard.press('r');
  await draw(diff,[.2,.3],[.6,.4]);
  await comment('Name the key');
  // The box is still selected. A click elsewhere first lets it go, as on a picture.
  await page.keyboard.press('Escape');
  await draw(diff,[.3,.6]);
  await comment('Why three?');
  assert.equal(await layers.count(),1);
  assert.deepEqual(await layers.locator('.picture-pin').allInnerTexts(),['1','2']);
  await at(diff).evaluate(view => {view.scrollTop = 150});
  await draw(diff,[.2,.1],[.5,.2]);
  await done();
  assert.equal(await layers.count(),1,'The place is in the first picture');
  await draw(diff,[.2,.5],[.5,.95]);
  await done();
  assert.equal(await layers.count(),2,'The drawing goes past the first picture');
  assert.ok(await layers.locator('img').evaluateAll(images => images.every(image => image.naturalWidth > 100)),'Each picture is ready');
  await shot('changes');
  // Undo has one history for the view.
  const lines = () => at('#docChanges .snapshot .hit').count(),before = await lines();
  await page.keyboard.press('Control+z');
  assert.equal(await lines(),before - 1);
  await page.keyboard.press('Control+y');
  assert.equal(await lines(),before);

  // The marks hide while the content under them is another one. A comment from the draft shows its picture.
  await page.keyboard.press('Escape');
  assert.equal(await draws(),'Draw on the view');
  await at('.changed-file > summary').nth(1).click();
  await layers.first().waitFor({state:'hidden'});
  await at('.annotations [data-click=toggle]').click();
  await at('.annotations .jump-note').filter({hasText:'Name the key'}).click();
  await at('.snapshot.still').waitFor();
  await shot('old-content');
  await done();
  await at('.snapshot.still').waitFor({state:'detached'});
  await at('.changed-file > summary').nth(1).click();
  await layers.first().waitFor();

  // A sent drawing leaves the view, also when the content is the same. The others on its picture stay.
  const pins = at('#docChanges .picture-pin:visible'),listed = at('#docChanges .review-note').filter({hasText:'Name the key'});
  const until = async (words,test) => {for (let i = 0; i < 80 && !await test(); i++) await page.waitForTimeout(100);assert.ok(await test(),words)};
  const numbers = async () => (await pins.allInnerTexts()).join();
  assert.equal(await numbers(),'1,2');
  await at('#docChanges .review-count').click();
  await listed.locator('.jump-note').click();
  await menu.getByRole('button',{name:'Send now'}).click();
  await listed.getByText('Sent').waitFor();
  await until('The sent drawing stays, or takes another one with it',async () => await numbers() === '2');
  assert.equal(await at('#docChanges .snapshot g.sent:visible').count(),0);
  await shot('one-sent');
  // The list opens it on the picture that the agent got.
  await listed.locator('.jump-note').click();
  await at('#docChanges .snapshot.still g.sent:visible').waitFor();
  assert.equal(await numbers(),'1,2');
  await shot('sent-on-picture');
  await done();
  await until('The sent drawing stays after its comment',async () => await numbers() === '2');
  await at('#docChanges .review-count').click();

  // A link and a field of a web page only take marks. A quote brings the picture into the message.
  await openView(app,'Browser');
  await page.keyboard.type('localhost:3000/checkout');
  await page.keyboard.press('Enter');
  await at('.browser input[name=card]').waitFor();
  // All about the comments is in the second bar: its tools are there before the drawing, and nothing moves for it.
  assert.equal(await at('.browser .review-bar').first().locator('.inspect, .review-count, [data-tool], [data-step]').count(),0);
  assert.ok(await at('.browser [data-step=undo]').isHidden());
  const [sheet,counter] = await Promise.all(['.review-page','.review-count'].map(part => at('.browser ' + part).boundingBox()));
  await at('.browser [data-tool=box]').click();
  assert.equal(await at('.browser [data-tool=box]').getAttribute('aria-checked'),'true');
  assert.ok(await at('.browser .note-bar [data-step=undo]').isVisible());
  assert.deepEqual(await Promise.all(['.review-page','.review-count'].map(part => at('.browser ' + part).boundingBox())),[sheet,counter]);
  await at('.browser [data-tool=box]').click();
  assert.equal(await at('.browser [data-tool][aria-checked=true]').count(),0,'A press on the tool in use does not stop it');
  await at('.browser [data-tool=pen]').click();
  await draw('.browser .review-page',[.88,.045]);
  assert.match(await at('.browser .address').inputValue(),/checkout$/);
  await menu.locator('[data-act=quote]').click();
  await at('#composer .ProseMirror img:not(.ProseMirror-separator)').first().waitFor();
  await shot('quote');

  // A sheet and a terminal work the same.
  await openView(app,'Terminals');
  // A drawing goes when the text under it changes. The server prints all the time, so the check draws on the quiet shell.
  await at('.term-names').getByRole('tab',{name:'shell'}).click();
  await at('.term-pane:visible .term-row').filter({hasText:/\S/}).first().waitFor();
  await at('.review-frame:visible .draw-view').click();
  // At the start of the view the wheel brings out what lies under the tools, and takes it back.
  const start = await at('.term-pane:visible').boundingBox();
  const wheel = async by => {
    await page.mouse.move(start.x + 100,start.y + 200);
    await page.mouse.wheel(0,by);
    await page.waitForTimeout(100);
    return (await at('.term-pane:visible').boundingBox()).y - start.y;
  };
  assert.ok(await wheel(-500) >= 0);
  assert.ok(await wheel(-60) > 30,'The top stays under the tools');
  await draw('.term-pane:visible',[.05,.02],[.5,.03]);
  await done();
  await layers.first().waitFor();
  assert.equal(await layers.count(),1);
  assert.equal(await wheel(60),0);

  // With the message all drawings leave the view, and the next one gets a picture of its own.
  await openView(app,'Changes');
  await layers.first().waitFor();
  await at('#send').click();
  await until('The drawings stay after the message',async () => await layers.count() === 0);
  await shot('all-sent');
  await at('#docChanges .draw-view').click();
  await draw(diff,[.2,.3],[.6,.4]);
  await done();
  assert.equal(await layers.count(),1);
  assert.equal(await at('#docChanges .snapshot g.sent:visible').count(),0,'A sent drawing comes back with a new one');
  await shot('next');

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('Every view takes drawings, the marks on one screen share one picture, and a sent one leaves the view.');
})().catch(error => {console.error(error);process.exit(1)});
