// Comments on the user's own message and on the steps of the agent, in the chat and in History.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {openView} = require('./lib/panel.cjs');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');

const shots = process.env.SHOTS;
let failed;

(async () => {
  const browser = await chromium.launch(),errors = [];
  const page = await browser.newPage({viewport:{width:1500,height:900},reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  page.on('pageerror',error => errors.push(error.stack));
  await page.goto(pathToFileURL('prototype.html').href+'#projects');
  const app = appOf(page),at = selector => app.locator(selector);
  await at('#projects').getByTitle('Open Backend',{exact:true}).click();
  await at('#paneTitle:enabled').waitFor();
  const shot = async name => {if (shots) await page.screenshot({path:`${shots}/steps-${name}.png`})};
  failed = async () => {
    console.error(errors.join('\n'),await at('body').evaluate(() => {
      const selection = getSelection(),range = selection.rangeCount && selection.getRangeAt(0);
      return range && [range.startContainer,range.endContainer].map(node => `${node.nodeName}.${node.className ?? ''} in ${node.parentElement?.className}: ${node.textContent.slice(0,60)}`);
    }));
    await shot('failed');
  };
  await at('#chat .work-group').first().waitFor({state:'attached'});

  const popup = at('.feedback-popup:not(.review-thread)'),notes = at('.annotations .jump-note');
  // The words that the page shows as a comment, in this column.
  const marked = (name,column) => at(column).evaluate((column,name) =>
    [...CSS.highlights.get(name)].filter(range => column.contains(range.startContainer)).map(range => range.toString()),name);
  async function save(words) {
    await popup.waitFor();
    if (!await popup.locator('textarea').count()) await popup.locator('[data-act=comment]').click();
    await popup.locator('textarea').fill(words);
    await popup.locator('textarea').press('Enter');
    await popup.waitFor({state:'hidden'});
  }

  // The message of the user, three clicks.
  const own = at('#chat .turn > .u-wrap .bubble').first();
  await own.locator('p').last().click({clickCount:3});
  const said = (await own.locator('p').last().innerText()).trim();
  await save('I meant the other page');
  assert.equal(await own.locator('.quote-tag').count(),1);
  assert.deepEqual(await marked('feedback-draft','#chat'),[said]);

  // Words in the content of a step in History. The same step in the chat shows them too.
  await openView(app,'History');
  const history = at('#activity');
  const id = await history.locator('.call:has(.code-row)').first().getAttribute('id');
  const step = at(`[id="${id}"]`),peer = at(`[id="${id.replace('side','inline')}"]`);
  await step.evaluate(el => {el.closest('.work-block').open = true});
  if (!await step.evaluate(el => el.open)) await step.locator(':scope > summary').click();
  await step.locator('.action-row > summary').first().click();
  const line = step.locator('.code-row').filter({visible:true}).first();
  await line.click({clickCount:3});
  await save('Why this line?');
  const [words] = await marked('feedback-draft','#activity');
  assert.equal(words,await line.evaluate(row => row.lastElementChild.textContent.trim()));
  assert.ok((await marked('feedback-draft','#chat')).includes(words),'The chat shows the comment too');
  assert.equal(await step.locator('.quote-tag').count(),0,'Nothing goes into a step');
  await shot('words');

  // A press on the words opens the comment again.
  await line.click();
  assert.equal(await popup.locator('textarea').inputValue(),'Why this line?');
  await page.keyboard.press('Escape');

  // A whole step, from its row. The second press opens the same comment.
  const comment = async row => {
    await row.locator(':scope > summary').hover();
    await row.locator('[data-comment-call]').click();
  };
  await comment(step);
  await shot('row');
  await save('Do not do this again');
  assert.equal(await at('.annotations').innerText(),'3 annotations');
  await comment(step);
  assert.equal(await popup.locator('textarea').inputValue(),'Do not do this again');
  await page.keyboard.press('Escape');

  // The list leads to the words, also in a folded step.
  await at('.annotations header button').first().click();
  assert.equal(await notes.count(),3);
  await step.evaluate(el => {el.open = false;el.closest('.work-block').open = false});
  await notes.filter({hasText:'Why this line?'}).click();
  await line.waitFor();
  assert.ok(await line.evaluate(el => {
    const {top,bottom} = el.getBoundingClientRect(),area = el.closest('.col').getBoundingClientRect();
    return top >= area.top && bottom <= area.bottom;
  }),'The words are in the view');

  // The agent gets the words with their step.
  await at('#input').press('Enter');
  const last = at('#chat .turn > .u-wrap .bubble').last();
  await last.getByText('Why this line?').waitFor();
  const text = await last.innerText();
  for (const part of ['My message:',said,'I meant the other page','Do not do this again']) assert.ok(text.includes(part),part+' is missing in '+text);
  assert.ok(await peer.count());
  await shot('sent');
  assert.deepEqual(errors,[]);

  await browser.close();
  console.log('The own message and the steps take comments in the chat and in History.');
})().catch(async error => {
  console.error(error);
  await failed?.();
  process.exit(1);
});
