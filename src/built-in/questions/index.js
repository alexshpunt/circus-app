// Questions of the agent as forms: in the chat, in the tab Questions and in the Inbox. The half in window.js finds them.
const createContexts = require('./context');
const createBlocks = require('./blocks');
const createTab = require('./tab');
const createInbox = require('./inbox');

module.exports = function showQuestions(circus) {
  let store;
  const getStore = () => store;
  circus.addStyles(require('./styles'));
  const contexts = createContexts(circus,getStore);
  const tab = createTab(circus,{getStore,contexts,reveal:key => blocks.reveal(key)});
  const inbox = createInbox(circus,{getStore,contexts});
  const blocks = createBlocks(circus,{getStore,contexts,showInTab:tab.show});
  const entry = circus.addView('end-of-chat',tab.drawEntry);
  circus.fromWindow(value => {
    store = value;
    contexts.sync();
    blocks.paint();
    tab.paint();
    inbox.paint();
    entry.update();
    const target = store.takeTarget(circus.chat.id);
    if (target) blocks.reveal(target);
  });
};
