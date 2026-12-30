// A web page or an HTML file in the app. It runs apart from Circus and hears of a tool in a message.
const assert = require('node:assert/strict');

/**
 * Waits until a press in the page chooses an element. A press directly after the button can come before the message, and
 * then the page itself gets it. The layer over the page is closed, but the page tells what lies at its middle.
 */
async function waitForPicking(page) {
  const isCovered = () => page.locator('html').evaluate(root =>
    document.elementFromPoint(innerWidth / 2,innerHeight / 2)?.matches('html > [popover=manual][aria-hidden=true]') ?? false);
  for (const end = Date.now() + 8000; !await isCovered();) {
    assert.ok(Date.now() < end,'The page does not let the user choose an element');
    await new Promise(resolve => setTimeout(resolve,20));
  }
}
module.exports = {waitForPicking};
