// The way from the Inbox to a question ends at the question: in a chat that is open, in one that is not open yet, and in
// a part of a long chat that is not loaded yet.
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
  const inbox = page.locator('#projects .head-count'),view = find('.ask-inbox');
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
    await inbox.click();
    await cardOf(prompt).hover();
    await cardOf(prompt).getByRole('button',{name:'Go to the chat'}).click();
    await view.waitFor({state:'hidden'});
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
  // The question is some parts back, and the button of the opened question goes there too.
  assert.equal(await find('#chat .ask',{hasText:OLD}).count(),0);
  await inbox.click();
  await cardOf(OLD).locator('.primary').click();
  await view.getByRole('button',{name:'Go to the chat'}).click();
  await isAt(OLD);
  // The user goes on from there.
  await find('#chat .ask',{hasText:OLD}).getByText('Blue',{exact:true}).click();
  await page.waitForTimeout(300);
  await isAt(OLD);
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The way from the Inbox ends at the question in its chat.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
