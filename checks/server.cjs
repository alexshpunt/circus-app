// Circus in an ordinary browser: the real server, Circus Core and Pi, whose model has fixed answers. Who can use the server is in
// server.test.mjs.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {startServer} = require('./lib/real-server.cjs');

const tabsOf = page => page.locator('.shell .chat-tab [role=tab]').allInnerTexts().then(names => names.map(name => name.trim()));
const step = words => process.env.STEPS && console.log('…',words);
const isConnected = page => page.waitForFunction(() => window.runner?.agents?.on().agents().length);
/** Waits for the draft in the chat in use. */
async function fieldHas({page,app}, wanted) {
  let value;
  for (const end = Date.now() + 15000;Date.now() < end;await page.waitForTimeout(100)) {
    value = await app.locator('#input').inputValue();
    if (value === wanted) return;
  }
  assert.equal(value,wanted);
}

(async () => {
  const browser = await chromium.launch(),circus = await startServer(browser),{model} = circus;
  try {
    const bare = await circus.openPage(circus.address.split('#')[0]);
    await bare.page.waitForURL('**/key');
    await bare.page.getByText('This browser has no key').waitFor();
    await bare.page.close();
    console.log('Without the key there is only the page that tells how to get it');

    model.answer('Hello','Hello from Pi');
    const {page,app,chat} = await circus.openPage(circus.address);
    await isConnected(page);
    assert.ok(!page.url().includes('#'),'The key stays in the address');
    for (const name of ['#minimize','#maximize','#closeWindow']) assert.equal(await page.locator(name).count(),0,name);
    await chat.open();
    await chat.send('Hello');
    await chat.answered('Hello from Pi');
    console.log('A message got its answer');
    // A phone continues the page behind its clock in this color, and the page of the review bar is dark.
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor),'rgb(239, 231, 217)');

    await app.locator('#input').fill('A draft');
    await page.locator('.shell .chat-tab.current [role=tab]').press('Control+t');
    await page.locator('.shell .chat-tab').nth(1).waitFor();
    const tabs = await tabsOf(page);
    step('reload ' + tabs);
    await page.reload();
    step('reloaded');
    await isConnected(page);
    step('connected');
    await page.locator('.shell .chat-tab').nth(tabs.length - 1).waitFor();
    assert.deepEqual(await tabsOf(page),tabs);
    await page.locator('.shell .chat-tab [role=tab]').first().click();
    await fieldHas({page,app},'A draft');
    await chat.answered('Hello from Pi');
    console.log('The tabs, the draft and the chat are back after a reload: ' + tabs.join(', '));

    const second = await circus.openPage(circus.address.split('#')[0]);
    await isConnected(second.page);
    const numbers = await Promise.all([page,second.page].map(each => each.evaluate(() => sessionStorage.getItem('circus.window'))));
    assert.deepEqual(numbers,['1','2']);
    await second.page.close();
    console.log('A second tab is a window of its own');

    const rest = Promise.withResolvers();
    model.answer('Count','One,',rest.promise);
    await chat.send('Count');
    await chat.answered('One,');
    await circus.stop();
    await app.locator('#status',{hasText:'The server of Circus does not run'}).waitFor();
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/server-gone.png'});
    rest.resolve(' two, three');
    await page.evaluate(() => {window.isOld = true});
    await circus.start('--no-open');
    await page.waitForFunction(() => !window.isOld);
    await chat.answered('One, two, three');
    assert.equal(await app.locator('#status',{hasText:'does not run'}).count(),0);
    console.log('The agent went on without the server, and the page came back by itself');

    // The address of the server that runs comes from a second start.
    await circus.start();
    const address = await circus.opened(0);
    assert.match(address,/#ticket=/);
    const one = await circus.openPage(address + '&window');
    await isConnected(one.page);
    model.answer('Link','See [the page](https://example.com/shop)');
    await one.chat.open();
    await one.chat.send('Link');
    await one.app.locator('#chat .reply a',{hasText:'the page'}).click();
    assert.equal(await circus.opened(1),'https://example.com/shop');
    console.log('In a window without an address bar, a link opens in the browser of the system');
    assert.deepEqual(circus.errors,[]);
  } catch (error) {
    if (process.env.SHOTS) for (const [index,page] of browser.contexts().flatMap(context => context.pages()).entries()) await page.screenshot({path:`${process.env.SHOTS}/server-failed-${index}.png`});
    if (circus.errors.length) console.error('Errors of the page:',circus.errors);
    throw error;
  } finally {
    await circus.close();
    await browser.close();
  }
})().catch(error => {console.error(error);process.exitCode = 1;process.exit()});
