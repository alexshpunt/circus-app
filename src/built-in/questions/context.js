// The comments that belong to an answer, and the files that open next to the chat.
const {create,fileName} = require('./dom');
const {plain,ownPath} = require('./text');

/** comments: of the extension. getStore(): the store of the window. */
module.exports = function createContexts(circus, comments, getStore) {
  const {kit,chat} = circus;
  const targets = new Map();
  // The files that the user opened, in the side panel: {path: {tab, goes, viewer}}.
  const opened = new Map();
  // The files of a question, and those in the text above it: {question: {own, above}}.
  const files = new WeakMap();
  let fileTabs;

  /** The place that collects the comments of an answer. */
  function targetOf({key,group}) {
    if (targets.has(key)) return targets.get(key);
    const store = getStore(),save = () => store.find(key) && store.change(store.find(key),{comments:target.marks()});
    // With other questions in the form the answers go only together.
    const send = group.questions.length === 1 && (mark => {
      mark.sent = false;
      save();
      sendAnswers(store.find(key).group);
    });
    const target = comments.createTarget({name:'answer',marks:store.answerOf({key}).comments,changed:save,...send && {send}});
    targets.set(key,target);
    return target;
  }
  /** The pictures of the comments are made here, just before the answers go. */
  async function wordsOf(question) {
    const target = targetOf(question),words = () => [question.key,target.text()];
    // The user can have written the comments in another chat of the window, or before a restart.
    if (!target.marks().some(({picture}) => picture)) return words();
    // Files load only in the page.
    const box = create('div',{className:'ask-context'});
    document.body.append(box);
    const viewer = comments.addFiles({box,into:target});
    try {
      await viewer.ready();
      // The pictures go with the viewer.
      return words();
    } finally {
      viewer.close();
      box.remove();
    }
  }
  const sendAnswers = group => getStore().send(group,async () =>
    Object.fromEntries(await Promise.all(group.questions.filter(question => getStore().answerOf(question).comments.length).map(wordsOf))));

  function filesOf(question) {
    const inProject = path => ownPath(path,chat.folder);
    if (!files.has(question)) files.set(question,{own:question.files.map(inProject),above:kit.named(question.before).filter(({path}) => path).map(({path}) => inProject(path))});
    return files.get(question);
  }
  /** The open question that a file belongs to: it names the file, or the text above it does. */
  function questionOf(path) {
    const store = getStore(),open = (store?.groupsOf(chat.id) ?? []).filter(group => !store.isSending(group)).flatMap(({questions}) => questions);
    return open.find(question => filesOf(question).own.includes(path)) ?? open.find(question => filesOf(question).above.includes(path));
  }
  function paintGoes(path) {
    const question = questionOf(path);
    opened.get(path).goes.textContent = question ? `Comments go to your answer: ${plain(question.prompt)}` : 'Comments go with your next message';
  }
  /** Shows a file in a tab of its own. */
  function openFile(named, {line} = {}) {
    const path = ownPath(named,chat.folder);
    if (!opened.has(path)) {
      fileTabs ??= circus.addTabs({name:'File of the chat',icon:'file'});
      const tab = fileTabs.create({label:fileName(path)}),goes = create('small',{className:'ask-goes'});
      // The view of the file has all the buttons.
      tab.box.classList.add('ask-user-tab');
      tab.box.append(goes);
      opened.set(path,{tab,goes});
    }
    const own = opened.get(path);
    own.tab.open();
    own.viewer ??= comments.addFiles({box:own.tab.box,into() {
      const question = questionOf(path);
      return question && targetOf(question);
    },bring:own.tab.open});
    paintGoes(path);
    try { own.viewer.open(path,{line}); } catch {
      own.viewer.close();
      own.tab.remove();
      opened.delete(path);
      kit.toast(`${fileName(path)} is not in this sample`);
      return;
    }
    return own.viewer;
  }
  /** Shows the place of a comment: in the chat, or in the file. */
  function goTo(mark) {
    if (!comments.reveal(mark)) openFile(mark.artifact)?.reveal(mark);
  }

  return {
    targetOf,openFile,send:sendAnswers,
    shelfOf:question => comments.createShelf(targetOf(question),{jump:goTo}),
    /** Takes the comments from the other views of the window, and closes the targets of the questions that are over. */
    sync() {
      for (const [key,target] of targets) {
        const question = getStore().find(key);
        if (question) target.set(getStore().answerOf(question).comments);
        else {
          target.close();
          targets.delete(key);
        }
      }
      for (const path of opened.keys()) paintGoes(path);
    }
  };
};
