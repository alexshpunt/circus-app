// The browser of the checks. It starts only on a machine that is marked for the checks.
require('./machine.cjs');
require('./large-frames.cjs');
const playwright = require('playwright-core'),{chromium} = playwright,launch = chromium.launch;

// No check measures how long a page loads. The limit of a check is for its own steps: a busy machine reads a page of some MB
// for longer than that.
const LOAD = 60000;
// How many times slower the page runs, see --slow of run.mjs.
const SLOW = Number(process.env.CHECKS_SLOW ?? 1);
chromium.launch = async options => {
  const browser = await launch.call(chromium,options),{newContext} = browser;
  // newPage() makes its context with this too.
  browser.newContext = async options => {
    const context = await newContext.call(browser,options);
    // A tip comes after some presses and would stand in the way. A check of the tips sets its own counts.
    await context.addInitScript(() => {
      try {localStorage.getItem('circus.tips') ?? localStorage.setItem('circus.tips','{"isOn":false}')} catch {}
    });
    context.on('page',page => {
      page.setDefaultNavigationTimeout(LOAD);
      if (SLOW > 1) slowDown(context,page);
    });
    return context;
  };
  return browser;
};
async function slowDown(context,page) {
  // The limits of the checks are for a page with a whole processor.
  const {setDefaultTimeout} = page;
  page.setDefaultTimeout = limit => setDefaultTimeout.call(page,limit * SLOW);
  try {
    await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate',{rate:SLOW});
  } catch (error) {
    // A page can close before it is slow.
    if (!page.isClosed()) throw error;
  }
}
module.exports = playwright;
