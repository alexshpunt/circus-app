// The terminals that the agent runs in the background: a row above the message field while one runs, and the tab Terminals.
const createTab = require('./tab');

module.exports = function showTerminals(circus) {
  circus.addStyles(require('./styles'));
  const tab = createTab(circus);
  const entry = circus.addView('end-of-chat',tab.drawEntry);
  let shown = tab.entryKey();
  circus.on('terminals',() => {
    tab.paint();
    if (shown === tab.entryKey()) return;
    shown = tab.entryKey();
    entry.update();
  });
};
