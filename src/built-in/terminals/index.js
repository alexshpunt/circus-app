// The terminals of the chat: a row above the message field while the agent runs one in the background, and a tab for each one.
// The user starts their own ones in a new tab.
const createTerminals = require('./terminals');

module.exports = function showTerminals(circus) {
  circus.addStyles(require('./engine-styles'));
  circus.addStyles(require('./styles'));
  const look = require('./look')();
  circus.addSettings(require('./settings')({look,kit:circus.kit}));
  const terminals = createTerminals(circus,look);
  const entry = circus.addView('end-of-chat',terminals.drawEntry);
  let shown = terminals.entryKey();
  circus.on('terminals',() => {
    terminals.paint();
    if (shown === terminals.entryKey()) return;
    shown = terminals.entryKey();
    entry.update();
  });
  // The agent got the message about the terminals that the user typed in, or the draft is back after a restart.
  circus.on('draft',terminals.paint);
};
