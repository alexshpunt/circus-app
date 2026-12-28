// The terminals that the agent runs in the background: a row above the message field while one runs, and the tab Terminals.
const createTab = require('./tab');

module.exports = function showTerminals(circus) {
  circus.addStyles(require('./engine-styles'));
  circus.addStyles(require('./colors').styles);
  circus.addStyles(require('./styles'));
  const look = require('./look')();
  circus.addSettings(require('./settings')({look,esc:circus.kit.esc}));
  const tab = createTab(circus,look);
  const entry = circus.addView('end-of-chat',tab.drawEntry);
  let shown = tab.entryKey();
  circus.on('terminals',() => {
    tab.paint();
    if (shown === tab.entryKey()) return;
    shown = tab.entryKey();
    entry.update();
  });
  // The mockup shows its subject at once.
  if (circus.chat.isDemo && shown) setTimeout(tab.show,900);
};
