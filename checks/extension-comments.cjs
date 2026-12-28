// Comments on what an extension shows and that does nothing for them itself: a block in an answer, a view, and a tab.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {openWithExtensions} = require('./lib/extension-agent.cjs');
const {openView} = require('./lib/panel.cjs');
const {reloadNative} = require('./lib/native.cjs');

const shots = process.env.SHOTS;
let failed;

// Runs in the page of the chat. The block and the tab draw all their content again with each press.
const PLAN = `export default function (circus) {
  let presses = 0;
  const steps = ['Pack the boxes','Rent a van','Call the neighbours'];
  const list = () => (presses ? '<li>Clean the cellar</li>' : '') + steps.filter((step,i) => presses < 2 || i !== 1).map(step => '<li>' + step + '</li>').join('');
  const tab = circus.addTab({name:'Plan',icon:'file',open:() => {tab.open();paint()}});
  function paint() {
    tab.box.innerHTML = '<div class="review-bar"><button>Again</button></div><div class="plan" style="flex:1;overflow:auto;padding:16px"><h2>Moving day</h2><ul>' + list() + '</ul><p>It starts at nine.</p></div>';
    tab.box.querySelector('button').onclick = () => {presses++;paint()};
  }
  let late = 0,hasDate = true;
  circus.addMessagePart({has:() => hasDate,take() {hasDate = false;return {text:'The date is Sunday.'}}});
  const view = circus.addView('end-of-chat',box => {
    box.innerHTML = '<p>The van ' + (late < 2 ? 'comes at noon' : 'is late') + '.</p><button>Later: ' + late + '</button>';
    box.querySelector('button').onclick = () => {late++;view.update()};
  });
  circus.addBlock('plan',(box, {source}) => {
    let count = 0;
    const draw = () => {
      box.innerHTML = '<p>' + source + '</p><button class="minibtn">Votes: ' + '|'.repeat(count) + '</button>';
      box.querySelector('button').onclick = () => {count++;draw()};
    };
    draw();
  });
}`;

// It has comments of its own on a part of its tab. All other text keeps the automatic ones.
const SHELF = `export default function (circus) {
  const comments = circus.addComments(),tab = circus.addTab({name:'Shelf',icon:'file',open:() => tab.open()});
  tab.box.innerHTML = '<p class="outer">The books are above.</p><div class="inner" style="position:relative;height:200px"><div class="review-page" tabindex="0"><p>The box is empty.</p></div></div>';
  const root = tab.box.querySelector('.inner'),page = root.firstElementChild,doc = {name:'Box',page,scope:'Lid'};
  comments.addContent({root,stage:root,current:() => doc,isShown:tab.isCurrent,open() {}}).passages.watch(doc);
  circus.addView('end-of-chat',box => {box.innerHTML = '<p>The shelf is full.</p>'});
}`;

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH}),errors = [];
  const page = await browser.newPage({viewport:{width:1500,height:900},reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  page.on('pageerror',error => errors.push(error.stack));
  const shot = async name => {if (shots) await page.screenshot({path:`${shots}/extension-comments-${name}.png`})};
  failed = async () => {
    console.error(errors.join('\n'));
    await shot('failed');
  };
  const app = await openWithExtensions(page,{extensions:{plan:'Plan',shelf:'Shelf'},entries:[],readFile:name => ({plan:PLAN,shelf:SHELF})[name],
    reply:'Here is the plan.\n\n```plan\nWe move on Sunday.\n```\n\nTell me what is missing.'});
  const at = selector => app.locator(selector),marked = name => at('body').evaluate((body,name) => [...CSS.highlights.get(name) ?? []].map(String),name);
  const draft = at('.annotations'),block = at('.reply-block');

  // The words of a block take a comment as all words of the answer. The comment stays when the block draws again.
  const chatPopup = at('.feedback-popup:not(.review-thread)');
  async function commentInChat(place,words) {
    await place.click({clickCount:3});
    await chatPopup.locator('[data-act=comment]').click();
    await chatPopup.locator('textarea').fill(words);
    await chatPopup.locator('textarea').press('Enter');
    await chatPopup.waitFor({state:'hidden'});
  }
  await commentInChat(block.locator('p'),'Sunday is too late');
  await commentInChat(at('.reply').getByText('Tell me what is missing.'),'The cat');
  const both = ['Tell me what is missing.','We move on Sunday.'];
  assert.deepEqual((await marked('feedback-draft')).sort(),both);
  await block.getByRole('button',{name:'Votes'}).click();
  await block.getByRole('button',{name:'Votes'}).click();
  assert.equal(await block.locator('.minibtn').innerText(),'Votes: ||');
  assert.deepEqual((await marked('feedback-draft')).sort(),both,'a comment lost its words');
  assert.equal(await block.locator('.quote-tag').count(),1);
  assert.equal(await at('.reply .quote-tag').count(),2);
  await shot('block');
  await block.locator('.quote-tag').click();
  assert.equal(await chatPopup.locator('textarea').inputValue(),'Sunday is too late');
  await page.keyboard.press('Escape');

  // A view next to the message field takes comments on its text and has no buttons for them.
  const view = at('.extension-frame').filter({hasText:'The van'}),viewPopup = at('#main>.review-thread:popover-open'),later = view.getByRole('button',{name:'Later'});
  await view.getByText('comes at noon').click({clickCount:3});
  await viewPopup.locator('[data-act=comment]').click();
  await shot('view');
  const field = await viewPopup.boundingBox(),place = await view.boundingBox();
  assert.ok(field.y + field.height <= place.y + 1,'the window covers the view');
  await viewPopup.locator('textarea').fill('Come earlier');
  await viewPopup.locator('textarea').press('Enter');
  await viewPopup.waitFor({state:'hidden'});
  assert.equal(await view.locator('.inspect,.draw-view,.review-count').count(),0);
  await later.click();
  assert.deepEqual(await marked('review-draft'),['The van comes at noon.']);
  await later.click();
  assert.deepEqual(await marked('review-draft'),[]);
  await draft.getByRole('button').first().click();
  await draft.locator('.jump-note',{hasText:'Come earlier'}).click();
  await view.locator('.gone-text',{hasText:'The van comes at noon.'}).waitFor();
  assert.equal(await viewPopup.locator('textarea').inputValue(),'Come earlier');
  await shot('view-gone');
  await page.keyboard.press('Escape');
  await view.locator('.gone-text').waitFor({state:'hidden'});

  // The tab has the tools of all views, and its own content below them.
  await openView(app,'Plan');
  const tab = at('#docExtension-plan'),popup = tab.locator('.review-thread'),count = tab.locator('.review-count');
  const again = tab.getByRole('button',{name:'Again'}),words = popup.locator('textarea');
  const plan = await tab.locator('.plan').boundingBox(),frame = await tab.boundingBox();
  assert.ok(Math.abs(plan.y + plan.height - frame.y - frame.height) < 2,'the content does not fill the tab');
  async function comment(text) {
    if (!await words.isVisible()) await popup.locator('[data-act=comment]').click();
    await words.fill(text);
    await words.press('Enter');
    await popup.waitFor({state:'hidden'});
  }
  await tab.getByText('Rent a van').click({clickCount:3});
  await comment('We have one');
  await tab.locator('.inspect').click();
  await tab.getByText('It starts at nine.').click();
  await comment('At ten');
  await tab.locator('.draw-view').click();
  const box = await tab.locator('.plan').boundingBox();
  await page.mouse.move(box.x + 40,box.y + 200);
  await page.mouse.down();
  await page.mouse.move(box.x + 160,box.y + 260,{steps:5});
  await page.mouse.up();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await draft.filter({hasText:'6 annotations'}).waitFor();
  assert.deepEqual(await marked('review-draft'),['Rent a van']);
  await shot('tab');

  // The content moved, also while the user writes. Then the words of one comment are gone.
  await tab.getByText('Pack the boxes').click({clickCount:3});
  await popup.locator('[data-act=comment]').click();
  await words.fill('All of them?');
  await again.evaluate(button => button.click());
  await tab.getByText('Clean the cellar').waitFor();
  assert.equal(await words.inputValue(),'All of them?');
  await words.press('Enter');
  await popup.waitFor({state:'hidden'});
  assert.deepEqual((await marked('review-draft')).sort(),['Pack the boxes','Rent a van']);
  assert.equal(await tab.locator('p.review-target').innerText(),'It starts at nine.');
  await again.click();
  await tab.getByText('Rent a van').waitFor({state:'hidden'});
  assert.deepEqual(await marked('review-draft'),['Pack the boxes']);
  await count.click();
  await tab.locator('.review-list button',{hasText:'Rent a van'}).click();
  await tab.locator('.gone-text',{hasText:'Rent a van'}).waitFor();
  assert.equal(await words.inputValue(),'We have one');
  await shot('gone');
  await page.keyboard.press('Escape');

  // After a restart the comment opens its tab, which is as at the start again.
  await page.waitForTimeout(600);
  await reloadNative(page);
  await block.waitFor();
  await draft.getByRole('button').first().click();
  await draft.locator('.jump-note',{hasText:'We have one'}).click();
  await popup.waitFor();
  assert.equal(await words.inputValue(),'We have one');
  assert.equal(await tab.locator('.gone-text').isVisible(),false);
  await page.keyboard.press('Escape');
  assert.deepEqual((await marked('review-draft')).sort(),['Pack the boxes','Rent a van','The van comes at noon.']);
  await shot('again');

  // The agent gets the comments with their words and the picture with the drawing.
  // The agent can run on this machine, so the message goes without a network too.
  await page.context().setOffline(true);
  await at('#input').click();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.sent.length > 0);
  await page.context().setOffline(false);
  const [{prompt}] = await page.evaluate(() => window.sent),text = prompt.map(part => part.text ?? '').join('\n');
  for (const part of ['Plan view','Come earlier','Plan tab · Moving day','**Rent a van**','We have one','At ten','All of them?']) assert.ok(text.includes(part),`${part} is missing in ${text}`);
  assert.ok(text.includes('The date is Sunday.'),'the message did not take the part of the extension');
  assert.equal(prompt.filter(({type}) => type === 'image').length,1);

  // Own comments on a part of the tab leave the automatic ones on all other text, and on the view.
  await openView(app,'Shelf');
  const shelf = at('#docExtension-shelf'),note = shelf.locator('.review-thread');
  for (const [words,sent] of [['The books are above.','Shelf tab · Start'],['The box is empty.','Box · Lid']]) {
    await shelf.getByText(words).click({clickCount:3});
    await note.locator('[data-act=comment]').first().click();
    assert.equal(await note.count(),1,'two windows for ' + words);
    await note.locator('textarea').fill('About ' + sent);
    await note.locator('textarea').press('Enter');
    await note.waitFor({state:'hidden'});
  }
  await at('.extension-frame').getByText('The shelf is full.').click({clickCount:3});
  await viewPopup.locator('[data-act=comment]').click();
  await viewPopup.locator('textarea').fill('Not yet');
  await viewPopup.locator('textarea').press('Enter');
  await at('#input').click();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.sent.some(({prompt}) => prompt?.some(({text}) => text?.includes('Not yet'))));
  const last = await page.evaluate(() => window.sent.findLast(({prompt}) => prompt).prompt.map(({text}) => text ?? '').join('\n'));
  for (const part of ['Shelf tab · Start','Box · Lid','Shelf view']) assert.ok(last.includes(part),`${part} is missing in ${last}`);
  assert.deepEqual(errors,[]);

  await browser.close();
  console.log('The blocks, views and tabs of an extension take comments, which follow their words.');
})().catch(async error => {
  console.error(error);
  await failed?.();
  process.exit(1);
});
