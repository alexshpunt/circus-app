// The page with the real watcher, the real Circus Core and a real Pi, whose model has fixed answers. All other browser checks play
// the agent, so only this one sees a fault between the parts.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {startApp} = require('./lib/real-app.cjs');

const scenarios = {
  async 'a message gets its answer'({app,model,openChat}) {
    model.answer('How many mugs?','There are ','twelve mugs.');
    await openChat();
    await app.locator('#input').fill('How many mugs?');
    await app.locator('#input').press('Enter');
    await app.locator('#chat .reply',{hasText:'There are twelve mugs.'}).waitFor();
    assert.equal(await app.locator('#chat .bubble',{hasText:'How many mugs?'}).count(),1);
  }
};

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  for (const [name,play] of Object.entries(scenarios)) {
    const errors = [],start = Date.now();
    const circus = await startApp(browser);
    circus.page.on('pageerror',error => errors.push(error.stack));
    try {
      await play(circus);
      assert.deepEqual(errors,[]);
      console.log(`${name}: ${((Date.now() - start) / 1000).toFixed(1)}s`);
    } catch (error) {
      if (process.env.SHOTS) await circus.page.screenshot({path:`${process.env.SHOTS}/real-agents-${name.replaceAll(' ','-')}.png`});
      console.error(`Failed: ${name}\n${errors.join('\n')}\nThe model got: ${JSON.stringify(circus.model.asked)}`);
      throw error;
    } finally {
      await circus.close();
    }
  }
  await browser.close();
})().catch(error => {console.error(error);process.exitCode = 1;process.exit()});
