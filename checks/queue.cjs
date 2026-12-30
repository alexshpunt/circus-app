// The messages that wait for the agent stand in one list above the message field. Each can go now, change or leave.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const uneven = require('./lib/gaps.cjs');

const LONG = 'Then run all tests and tell me what changed in the balance of the game. '.repeat(4).trim();
const ANSWER = '**How does the stamina come back?** While walking and standing, and a buff makes it faster';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({viewport:{width:1280,height:800}}),errors = [];
  page.setDefaultTimeout(6000);
  page.on('pageerror',error => errors.push(error.stack));
  const shot = name => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/queue-${name}.png`});
  const app = appOf(page),at = selector => app.locator(selector);
  const rows = at('#queued .queue-row'),input = at('#input'),bubbles = at('#chat .bubble');
  const write = async (text, key = 'Enter') => {
    await input.fill(text);
    await input.press(key);
  };
  const said = () => at('#queued .queue-say').allTextContents();
  const press = (row, name) => rows.nth(row).getByRole('button',{name,exact:false}).click();
  const even = async () => assert.deepEqual((await at('body').evaluate(uneven)).problems.filter(problem => problem.includes('queue')),[]);
  const start = async () => {
    await page.goto('about:blank');
    await page.goto(pathToFileURL('prototype.html').href);
    await input.waitFor();
    await write('Find the slow query');
    await at('#chat .turn').last().getByText('Find the slow query').waitFor();
  };
  try {
    await start();
    // A message for after the work goes behind one for the next step.
    await write(LONG,'Alt+Enter');
    await write('Third','Alt+Enter');
    await write(ANSWER,'Alt+Enter');
    assert.equal(await rows.count(),3);
    assert.equal(await bubbles.getByText('Third').count(),0,'a message that waits is not in the chat yet');
    assert.deepEqual(await at('#queued .queue-when').allTextContents(),Array(3).fill('After the work'));
    assert.equal(await at('#queued .queue-ask').textContent(),'How does the stamina come back?');
    assert.ok(!(await said()).join().includes('**'));
    const heights = await rows.evaluateAll(list => list.map(row => row.offsetHeight));
    assert.ok(Math.max(...heights) < 40,`a long message has one line: ${heights}`);
    await shot('waits');
    await even();

    // A press on the text shows all of it.
    await at('#queued .queue-text').first().click();
    assert.ok(await rows.first().evaluate(row => row.offsetHeight) > 50);
    await shot('open');
    await at('#queued .queue-text').first().press('Enter');
    assert.ok(await rows.first().evaluate(row => row.offsetHeight) < 40);

    // The edit keeps the draft below and holds the ones behind it.
    await input.fill('My draft');
    await press(1,'Edit');
    const field = at('#queued textarea');
    assert.equal(await field.inputValue(),'Third');
    assert.equal(await rows.nth(2).locator('.queue-when').textContent(),'After your edit');
    await even();
    await shot('edit');
    // The keys go where the focus is. A key that the check sends to the field itself would bring the focus back.
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('Changed');
    await page.keyboard.press('Enter');
    await field.waitFor({state:'detached'});
    assert.equal((await said())[1],'Changed');
    assert.equal(await input.inputValue(),'My draft');
    assert.ok(await at('#queued [data-queue=edit]').nth(1).evaluate(node => node === document.activeElement),'the focus stays in the row');
    await press(1,'Edit');
    await field.fill('Not this');
    await field.press('Escape');
    await field.waitFor({state:'detached'});
    assert.equal((await said())[1],'Changed');

    // Remove has a way back, to the same place.
    await press(1,'Remove');
    assert.equal(await rows.nth(1).textContent(),'Message removedUndo');
    await shot('undo');
    await at('#queued').getByRole('button',{name:'Undo'}).press('Enter');
    assert.equal((await said())[1],'Changed');
    // A stop leaves the queue to the user.
    await input.fill('');
    await input.press('Escape');
    await at('#queued .queue-when').first().getByText('Waits for you').waitFor();
    assert.equal(await rows.count(),3);
    await shot('stopped');
    await press(2,'Take back');
    await at('#queued .gone').waitFor({state:'detached',timeout:9000});
    assert.equal(await rows.count(),2);

    // Send now takes this one first, and the other one stays.
    await press(1,'Send now');
    await bubbles.last().getByText('Changed').waitFor();
    assert.equal(await rows.count(),1);
    await write('More','Alt+Enter');
    await press(1,'Send now');
    await bubbles.last().getByText('More').waitFor();
    assert.equal(await rows.count(),1,'the work stops for the message, and the queue stays');

    // The work stops during an edit, and the field keeps the focus all the time.
    await start();
    await write('Third','Alt+Enter');
    await write('Fourth','Alt+Enter');
    await press(0,'Edit');
    await field.evaluate(node => {
      window.lostFocus = 0;
      node.addEventListener('blur',() => window.lostFocus++);
    });
    await page.keyboard.type(' and');
    await at('body').evaluate(body => new Promise(resolve => {
      new MutationObserver(resolve).observe(body.querySelector('#queued'),{childList:true});
      // A press of the mouse would take the focus itself.
      body.querySelector('#send').click();
    }));
    await page.keyboard.type(' more');
    assert.equal(await field.inputValue(),'Third and more');
    assert.equal(await field.evaluate(() => window.lostFocus),0);
    await page.keyboard.press('Enter');
    await bubbles.getByText('Third and more').waitFor();

    // A narrow window keeps the words and the buttons.
    await write(ANSWER,'Alt+Enter');
    await page.setViewportSize({width:380,height:700});
    assert.equal(await at('#queued .queue-when').first().isVisible(),false);
    for (const button of await at('#queued .icon-button').all()) assert.ok(await button.isVisible());
    const over = await at('#queued').evaluate(list => list.scrollWidth - list.clientWidth);
    assert.ok(over <= 0,`nothing stands out of the list: ${over}`);
    await shot('narrow');
    await page.setViewportSize({width:1280,height:800});
    await at('html').evaluate(root => {root.dataset.theme = 'ink'});
    await shot('ink');
    assert.deepEqual(errors,[]);
    console.log('queue passed');
  } catch (error) {
    await shot('failure');
    throw error;
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});
