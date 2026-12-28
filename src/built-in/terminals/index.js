// The terminals that the agent runs in the background: a row above the message field while one runs, and the tab Terminals.
const createTab = require('./tab');

module.exports = function showTerminals(circus) {
  circus.addStyles(require('./engine-styles'));
  circus.addStyles(require('./colors').styles);
  circus.addStyles(require('./styles'));
  const look = require('./look')();
  circus.addSettings(require('./settings')({look,kit:circus.kit}));
  const tab = createTab(circus,look);
  const entry = circus.addView('end-of-chat',tab.drawEntry);
  let shown = tab.entryKey();
  circus.on('terminals',() => {
    tab.paint();
    if (shown === tab.entryKey()) return;
    shown = tab.entryKey();
    entry.update();
  });
  // The agent got the message about the terminals that the user typed in, or the draft is back after a restart.
  circus.on('draft',tab.paint);
};
