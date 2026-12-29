// Questions of the agent as forms in the chat, and the tab Resources. The half in window.js finds the questions and has the Inbox.
const createContexts = require('./context');
const createBlocks = require('./blocks');
const createResources = require('./resources');
const {create,button,drawing} = require('./dom');
const {isAnswered} = require('./text');

module.exports = function showQuestions(circus) {
  let store,isFollowing = false;
  const {kit,chat} = circus,getStore = () => store,comments = circus.addComments();
  circus.addStyles(require('./styles'));
  const contexts = createContexts(circus,comments,getStore);
  const blocks = createBlocks(circus,{getStore,contexts,drawn:followRoute});
  const resources = createResources(circus,{getStore,openFile:contexts.openFile,goToQuestion:blocks.reveal});
  // A comment on the message of a question can be a part of the answer.
  const route = comments.addRoute(element => {
    const question = blocks.openAt(element);
    return question && contexts.targetOf(question);
  });
  /** A block can be drawn before its message is in the page. */
  function followRoute() {
    if (isFollowing) return;
    isFollowing = true;
    setTimeout(() => {
      isFollowing = false;
      route.changed();
    });
  }

  let last;
  const open = () => (store?.groupsOf(chat.id) ?? []).filter(group => !store.isSending(group)).flatMap(({questions}) => questions);
  /** Each press goes to the next question without an answer, and after the last one to the first. When all have one, to those that are not sent. */
  function goToNext() {
    const waiting = open().filter(one => !isAnswered(store.answerOf(one))),keys = (waiting.length ? waiting : open()).map(({key}) => key);
    last = keys[(keys.indexOf(last) + 1) % keys.length];
    if (last) blocks.reveal(last);
  }
  /** The row above the message field. It stays until the answers go. */
  const entry = circus.addView('end-of-chat',place => {
    const number = open().length;
    if (!number) return;
    const row = button('view-row ask-call','',goToNext,'Go to the next question');
    row.append(drawing(kit.icon('prompt')),create('span',{textContent:'Questions'}),create('small',{textContent:number + ' open'}),drawing(kit.down));
    place.append(row);
  });
  circus.fromWindow(value => {
    store = value;
    contexts.sync();
    blocks.paint();
    resources.paint();
    entry.update();
    followRoute();
    const target = store.takeTarget(chat.id);
    if (target) blocks.reveal(target);
  });
};
