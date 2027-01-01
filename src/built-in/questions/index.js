// Questions of the agent as forms in the chat, and the tab Resources. The half in window.js finds the questions and has the Inbox.
const createContexts = require('./context');
const createBlocks = require('./blocks');
const createResources = require('./resources');
const createPanel = require('./panel');

module.exports = function showQuestions(circus) {
  let store;
  const {kit,chat} = circus,getStore = () => store,comments = circus.addComments();
  circus.addStyles(require('./styles'));
  const contexts = createContexts(circus,comments,getStore);
  const blocks = createBlocks(circus,{getStore,contexts});
  const resources = createResources(circus,{getStore,openFile:contexts.openFile,goToQuestion:blocks.reveal});

  /** The row above the message field. It stays until the answers go. */
  const panel = createPanel(kit,{goTo:blocks.reveal,close:question => store.clear([question])});
  circus.addView('end-of-chat',place => place.append(panel.element));
  const open = () => (store?.groupsOf(chat.id) ?? []).filter(group => !store.isSending(group)).flatMap(({questions}) => questions);
  circus.fromWindow(value => {
    store = value;
    contexts.sync();
    blocks.paint();
    resources.paint();
    panel.paint(open(),store.answerOf);
    const target = store.takeTarget(chat.id);
    if (target) blocks.reveal(target.key,target);
  });
};
