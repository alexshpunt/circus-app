// Two apps on one computer with the real Circus Core: they show the same projects, chats and drafts, and do nothing two times.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {startApp} = require('./lib/real-app.cjs');

const LIMIT_MS = 15000;
const rowsIn = page => page.evaluate(() => [...frames.keys()].find(frame => frame.projects).projects.rows()
  .map(({kind,parent,fields:{name,archived,harness}}) => ({kind,name,inside:!!parent,archived:!!archived,harness})));
const projects = page => page.locator('#projects');
/** Waits until the value of read() is the wanted one. */
async function becomes(read, wanted, what) {
  const end = Date.now() + LIMIT_MS;
  for (;;) {
    const value = await read();
    try {return assert.deepEqual(value,wanted,what)}
    catch (error) {if (Date.now() > end) throw error}
    await new Promise(done => setTimeout(done,100));
  }
}
const isSame = async (one, other) => {
  const end = Date.now() + LIMIT_MS;
  for (;;) {
    const [here,there] = [await rowsIn(one.page),await rowsIn(other.page)];
    if (JSON.stringify(here) === JSON.stringify(there)) return here;
    if (Date.now() > end) assert.deepEqual(there,here);
    await new Promise(done => setTimeout(done,100));
  }
};
const select = (window, name) => projects(window.page).locator('.topic .primary',{hasText:name}).first().click();
const typed = window => window.app.locator('#input').inputValue();

const scenarios = {
  async 'chats and drafts of one app come to the other'(circus) {
    const {chat,model,app,page} = circus;
    model.answer('How many mugs?','There are twelve mugs.');
    await chat.open();
    await chat.send('How many mugs?');
    await chat.answered('There are twelve mugs.');
    const other = await circus.openApp();
    const rows = await isSame(circus,other);
    assert.equal(rows.filter(({harness}) => harness === 'pi').length,1,JSON.stringify(rows));
    const {name} = rows.find(({harness}) => harness === 'pi');
    await select(other,name);
    await other.app.locator('#chat .reply',{hasText:'There are twelve mugs.'}).waitFor();

    await app.locator('#input').fill('And the plates');
    await becomes(() => typed(other),'And the plates','the draft did not come');
    await other.app.locator('#input').fill('And the plates?');
    await becomes(() => typed(circus),'And the plates?','the draft did not come back');

    model.answer('And the plates?','I count nine plates.');
    await app.locator('#input').press('Enter');
    await chat.answered('I count nine plates.');
    await other.app.locator('#chat .reply',{hasText:'I count nine plates.'}).waitFor();
    await becomes(() => typed(other),'','the sent draft stays');
    await page.waitForTimeout(1500);
    assert.deepEqual([await typed(circus),await typed(other)],['','']);
    assert.equal(model.asked.filter(text => JSON.stringify(text).includes('And the plates?')).length,1,'the message went out two times');
  }
};

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const [only] = process.argv.slice(2);
  for (const [name,play] of Object.entries(scenarios).filter(([name]) => !only || name.includes(only))) {
    const errors = [],start = Date.now(),circus = await startApp(browser);
    const listen = page => {
      page.on('pageerror',error => errors.push(error.stack));
      page.on('console',message => {if (message.type() === 'error') errors.push(message.text())});
    };
    browser.contexts().forEach(context => context.pages().forEach(listen));
    try {
      await play(circus);
      assert.deepEqual(errors,[]);
      console.log(`${name}: ${((Date.now() - start) / 1000).toFixed(1)}s`);
    } catch (error) {
      console.error(`Failed: ${name}\n${errors.join('\n')}\nThe model got: ${JSON.stringify(circus.model.asked).slice(0,2000)}`);
      throw error;
    } finally {
      await circus.close();
    }
  }
  await browser.close();
})().catch(error => {console.error(error);process.exitCode = 1;process.exit()});
