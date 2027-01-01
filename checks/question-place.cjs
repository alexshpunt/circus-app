// The way from the Inbox to a question ends at the question: in a chat that is open, in one that is not open yet, and in
// a part of a long chat that is not loaded yet. An answer leads from there to the next question and not to the end of the chat.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {reloadNative} = require('./lib/native.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');

const SHOP = '/home/ada/shop',shots = process.env.SHOTS;
const OLD = 'Which color of the walls?',MIDDLE = 'Which lamp?',LAST = 'Which door?';
const block = (prompt, kind = ' background') => ['```question' + kind,prompt,'- Red','- Blue','```'].join('\n');
const paragraphs = Array.from({length:12},(_,number) => `Paragraph ${number}.`).join('\n\n');
const timeOf = number => new Date(Date.UTC(2026,11,27,9,number)).toISOString();
// Each question stands between long texts, so neither end of its answer shows it.
const talkOf = asked => Array.from({length:30},(_,turn) => [
  {from_user:true,text:`Message ${turn}`,time:timeOf(2 * turn)},
  {from_user:false,text:[paragraphs,...asked[turn] ? [asked[turn]] : [],paragraphs].join('\n\n'),time:timeOf(2 * turn + 1)}
]).flat();
const talks = {
  house:talkOf({3:block(OLD),25:block(MIDDLE),29:block(LAST,'')}),
  shop:[{from_user:true,text:'Plan the payments',time:timeOf(0)},{from_user:false,text:'Done.',time:timeOf(1)}]
};

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1500,height:950},reducedMotion:'reduce'}),errors = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror',error => errors.push(error.stack));
  const app = appOf(page),find = (selector, options) => app.locator(selector,options);
  const inbox = page.locator('#projects .head-count[title^=Inbox]');
  const cardOf = prompt => page.locator('#sections .row.section',{hasText:prompt});

  /** The question is a form in the middle of the chat, and it stays there. */
  async function isAt(prompt) {
    const form = find('#chat .ask',{hasText:prompt}).last();
    try {
      await form.waitFor();
      await page.waitForTimeout(700);
      const off = await form.evaluate(form => {
        const column = document.querySelector('#chat'),area = column.getBoundingClientRect(),box = form.getBoundingClientRect();
        const end = area.bottom - (parseFloat(getComputedStyle(column).scrollPaddingBottom) || 0);
        return Math.round((box.top + box.bottom - area.top - end) / 2);
      });
      assert.ok(Math.abs(off) < 60,`${prompt} is ${off}px off the middle`);
    } finally {
      if (shots) await page.screenshot({path:`${shots}/question-place-${prompt.split(' ')[1]}.png`});
    }
  }
  async function goFrom(prompt) {
    // The list stays open after the first choice.
    if (await inbox.isVisible()) await inbox.click();
    await cardOf(prompt).locator('.primary').click();
  }

  await openWithDisks(page,{disks:{'':createDisk(SHOP,{'plan.md':'# Plan'})},talks,part:10});
  await openChat(page,{title:'House',session:'house',folder:SHOP});
  await find('#chat .reply').first().waitFor();
  await openChat(page,{title:'Payments',session:'shop',folder:SHOP});
  await find('#chat .reply',{hasText:'Done.'}).first().waitFor();
  // The agent of the long chat sleeps, so the window does not open the chat by itself after a restart.
  await page.evaluate(() => {
    const {captureSession} = window;
    window.captureSession = () => JSON.parse(JSON.stringify(captureSession(),(_,value) => value?.name === 'House' ? {...value,awake:false} : value));
  });
  await page.waitForTimeout(600);
  await reloadNative(page);
  await inbox.filter({hasText:'3'}).waitFor();

  // The chat is not open since the start of the window.
  await find('#chat .reply').first().waitFor();
  const texts = await Promise.all(page.frames().slice(1).map(frame => frame.locator('#chat').innerText()));
  assert.ok(!texts.some(text => text.includes('Message 29')),'the long chat is not open');
  await goFrom(LAST);
  await isAt(LAST);
  // The chat is open and stands at another place.
  await goFrom(MIDDLE);
  await isAt(MIDDLE);
  // The question is some parts back.
  assert.equal(await find('#chat .ask',{hasText:OLD}).count(),0);
  await goFrom(OLD);
  await isAt(OLD);
  // The user goes on from there.
  await find('#chat .ask',{hasText:OLD}).getByText('Blue',{exact:true}).click();
  await page.waitForTimeout(300);
  await isAt(OLD);

  const said = () => page.evaluate(() => talks.house.at(-1).text),marked = page.locator('#sections .row.current .name');
  const isFocused = prompt => find('#chat .ask',{hasText:prompt}).getByRole('radio').first().evaluate(row => row.matches(':focus'));
  // An answer that fails keeps the user at its form.
  await page.evaluate(() => {window.fails = 'No connection'});
  await find('#chat').getByRole('button',{name:'Send answer'}).first().waitFor();
  await page.keyboard.press('Control+Enter');
  await find('#chat .launch-error').waitFor();
  await isAt(OLD);
  assert.equal(await marked.textContent(),OLD);
  await page.evaluate(() => {window.fails = ''});
  await find('#chat .launch-error').getByRole('button',{name:'Try again'}).click();
  // Then the next row of the Inbox has the user and the keys.
  await marked.filter({hasText:MIDDLE}).waitFor();
  await isAt(MIDDLE);
  assert.equal(await said(),`**${OLD}** Blue`);
  assert.ok(await isFocused(MIDDLE),'the keys go to the next question');

  // Without the Inbox the chat stays at its place while another question is open, also when the agent writes.
  const chat = find('#chat'),topOf = prompt => find('#chat .ask-head',{hasText:prompt}).last().evaluate(head => Math.round(head.getBoundingClientRect().top));
  const rest = () => chat.evaluate(chat => Math.round(chat.scrollHeight - chat.scrollTop - chat.clientHeight));
  await page.locator('#projects .back').click();
  await find('#chat .ask',{hasText:MIDDLE}).getByText('Red',{exact:true}).click();
  const before = await topOf(MIDDLE);
  await page.keyboard.press('Control+Enter');
  await page.waitForFunction(words => talks.house.at(-1).text === words,`**${MIDDLE}** Red`);
  await page.evaluate(words => say('house',words),paragraphs);
  await page.waitForTimeout(700);
  assert.ok(Math.abs(await topOf(MIDDLE) - before) < 20,'the chat moved after an answer');
  assert.ok(await rest() > 500);
  // The last one is in sight at the end of the chat, and the text of the agent does not push it away.
  await find('.ask-call summary').click();
  await find('.ask-call .view-row',{hasText:LAST}).click();
  await isAt(LAST);
  await page.evaluate(words => say('house',words),paragraphs);
  await isAt(LAST);
  // After the last answer the chat goes to its end and follows the agent.
  await find('#chat .ask',{hasText:LAST}).getByText('Blue',{exact:true}).click();
  await find('#chat').getByRole('button',{name:'Send answer'}).click();
  await page.waitForFunction(words => talks.house.at(-1).text === words,`**${LAST}** Blue`);
  await page.waitForTimeout(500);
  assert.ok(await rest() < 2,'the last answer leads to the end');
  await page.evaluate(words => say('house',words),paragraphs);
  await page.waitForTimeout(500);
  assert.ok(await rest() < 2,'the chat follows again');
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The way from the Inbox ends at the question in its chat, and an answer leads to the next one.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
