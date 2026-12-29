// The browser of the checks. It starts only on a machine that is marked for the checks.
require('./machine.cjs');
require('./large-frames.cjs');
const playwright = require('playwright-core'),{chromium} = playwright,launch = chromium.launch;

// No check measures how long a page loads. The limit of a check is for its own steps: a busy machine reads a page of some MB
// for longer than that.
const LOAD = 60000;
chromium.launch = async options => {
  const browser = await launch.call(chromium,options),{newContext} = browser;
  // newPage() makes its context with this too.
  browser.newContext = async options => {
    const context = await newContext.call(browser,options);
    context.on('page',page => page.setDefaultNavigationTimeout(LOAD));
    return context;
  };
  return browser;
};
module.exports = playwright;
