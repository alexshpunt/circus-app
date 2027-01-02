// The comments that belong to an answer, and the files that open next to the chat.
const {create,fileName} = require('./dom');
const {plain,ownPath} = require('./text');

/** comments: of the extension. getStore(): the store of the window. */
module.exports = function createContexts(circus, comments, getStore) {
  const {kit,chat} = circus;
  const targets = new Map();
  // The files that the user opened, in the side panel: {path: {tab, goes, viewer}}.
  const opened = new Map();
  // chosen: the key of the question whose field gets the comments.
  let fileTabs,chosen;

  /** The place that collects the comments of an answer. */
  function targetOf({key}) {
    if (targets.has(key)) return targets.get(key);
    const store = getStore();
    let count = store.answerOf({key}).comments.length;
    // The form can stand far from the commented words, so the user would not see where a new comment went.
    function changed() {
      const now = target.marks().length,question = store.find(key);
      if (question) store.change(question,{comments:target.marks()});
      if (now > count && question) kit.toast(`Added to your answer: ${plain(question.prompt)}`);
      count = now;
    }
    const choice = isChosen => {
      chosen = isChosen ? key : undefined;
      paintGoes();
    };
    const target = comments.createTarget({name:'answer',marks:store.answerOf({key}).comments,changed,choice});
    targets.set(key,target);
    return target;
  }
  /** The comments of an answer as Markdown. Their pictures are made here, just before they go. */
  async function textOf(target) {
    const words = () => target.text();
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
  /** The form gives the focus away when it sends. So a focus means that the user does something else already. */
  const isWaiting = () => document.activeElement === document.body || !!document.activeElement.closest('[inert]');
  /** The files of an answer and its comments, as Markdown. */
  async function wordsOf(question) {
    const {files,comments:marks} = getStore().answerOf(question);
    return [circus.message.writeFiles(files),marks.length && await textOf(targetOf(question))].filter(Boolean).join('\n\n');
  }
  async function sendAnswers(group) {
    // The user can press Send while speaking.
    if (!await circus.message.finishRecording()) return;
    await getStore().send(group,async questions =>
      Object.fromEntries(await Promise.all(questions.map(async question => [question.key,await wordsOf(question)]))),isWaiting);
  }

  function paintGoes() {
    const question = chosen && getStore().find(chosen);
    for (const {goes} of opened.values()) goes.textContent = question ? `Comments go to your answer: ${plain(question.prompt)}` : 'Comments go with your next message';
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
    own.viewer ??= comments.addFiles({box:own.tab.box,bring:own.tab.open});
    paintGoes();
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
          if (chosen === key) chosen = undefined;
        }
      }
      paintGoes();
    }
  };
};
