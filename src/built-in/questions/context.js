// What a question is about: the message of the agent above it and its files. The comments on them belong to the answer.
const {create,button,drawing,isInside,fileName} = require('./dom');

const MESSAGE = 'Message';

/** getStore(): the store of the window. */
module.exports = function createContexts(circus, getStore) {
  const {kit} = circus,comments = circus.addComments();
  const targets = new Map(),views = new Map();
  // What the user reads and how far: {key: {name, tops}}. It is the same in the tab and in the Inbox.
  const reading = new Map();
  // The files that the user opened from a question, in the side panel: {question and path: {key, tab, viewer}}.
  const opened = new Map();
  let fileTabs;

  /** The place that collects the comments of an answer. */
  function targetOf({key}) {
    if (targets.has(key)) return targets.get(key);
    const store = getStore(),save = () => store.find(key) && store.change(store.find(key),{comments:target.marks()});
    const target = comments.createTarget({name:'answer',marks:store.answerOf({key}).comments,changed:save,
      // "Send now" sends the whole answer, and the question is over. With other questions open the comment waits for them.
      send(mark) {
        mark.sent = false;
        save();
        const {group} = store.find(key);
        if (store.missing(group)) kit.toast('Added to your answer. It goes when the other questions have an answer too');
        else send(group);
      }});
    targets.set(key,target);
    return target;
  }
  /** The pictures of the comments are made here, just before the answers go. */
  async function wordsOf(question) {
    const target = targetOf(question);
    // The user can have written the comments in another chat of the window, or before a restart.
    if (target.marks().some(({picture}) => picture)) await (views.get('inbox' + question.key) ?? viewOf(question,'tab')).ready();
    return [question.key,target.text()];
  }
  const send = group => getStore().send(group,async () =>
    Object.fromEntries(await Promise.all(group.questions.filter(question => getStore().answerOf(question).comments.length).map(wordsOf))));

  /** The files of this chat follow its folder. */
  const placeOf = chat => chat === circus.chat.id ? undefined : getStore().describe(chat)?.place;
  function drop(id) {
    const {tab,viewer} = opened.get(id);
    viewer?.close();
    tab.remove();
    opened.delete(id);
  }
  /** Shows a file that the agent named, next to the question. A comment on it belongs to the answer. */
  function openFile({key,chat}, {path,line}) {
    const id = JSON.stringify([key,path]);
    if (!opened.has(id)) {
      // The first kind of tabs is Questions, and its place in the stored layout has no number.
      fileTabs ??= circus.addTabs({name:'File of a question',icon:'file'});
      const tab = fileTabs.create({label:fileName(path)});
      // The view of the file has all the buttons.
      tab.box.classList.add('ask-user-tab');
      opened.set(id,{key,tab});
    }
    const own = opened.get(id);
    own.tab.open();
    own.viewer ??= comments.addFiles({box:own.tab.box,into:targetOf({key}),place:placeOf(chat),bring:own.tab.open});
    try { own.viewer.open(path,{line}); } catch {
      drop(id);
      kit.toast(`${fileName(path)} is not in this sample`);
      return;
    }
    return own.viewer;
  }

  function createView(question, place) {
    const {key,before,files,chat} = question,names = [...before ? [MESSAGE] : [],...files];
    if (!reading.has(key)) reading.set(key,{name:names[0],tops:new Map()});
    const own = reading.get(key),box = create('div',{className:'ask-context'}),steps = create('div',{className:'ask-steps'});
    const buttons = names.map(name => {
      const step = button('',name === MESSAGE ? name : fileName(name),() => show(name),name === MESSAGE ? 'What the agent wrote' : name);
      if (name !== MESSAGE) step.prepend(drawing(kit.icon('file')));
      return step;
    });
    steps.append(...buttons);
    const page = () => box.querySelector('.review-page:not([hidden])');
    let viewer;
    box.addEventListener('scroll',({target}) => {if (target === page()) own.tops.set(own.name,target.scrollTop)},true);
    function start() {
      viewer ??= comments.addFiles({box,into:targetOf(question),head:steps,texts:before ? [{name:MESSAGE,text:before}] : [],
        place:placeOf(chat),openFile:target => openFile(question,target),
        shown(name) {
          own.name = name;
          buttons.forEach((step,index) => step.setAttribute('aria-pressed',names[index] === name));
        }});
    }
    function show(name = own.name) {
      start();
      const top = own.tops.get(name) ?? 0;
      try { viewer.open(name); } catch { return kit.toast(`${fileName(name)} is not in this sample`); }
      requestAnimationFrame(() => page()?.scrollTo(0,top));
    }
    return {box,place,page,show,
      isBusy:() => !!viewer?.isBusy(),
      go(by) {
        const next = names[names.indexOf(own.name) + by];
        if (next) show(next);
      },
      reveal(mark) {
        // The user commented on a file from the text.
        if (mark.disk && !files.includes(mark.artifact)) return openFile(question,{path:mark.artifact})?.reveal(mark);
        start();
        viewer.reveal(mark);
      },
      ready() {
        // Files load only in the page. The place of the view takes the box from here.
        if (!box.isConnected) document.body.append(box);
        start();
        return viewer.ready();
      },
      close() {
        viewer?.close();
        if (box.parentElement === document.body) box.remove();
      }};
  }
  /** place: "tab" or "inbox". A view stays while its question is open. */
  function viewOf(question, place) {
    const id = place + question.key;
    if (!views.has(id)) views.set(id,{key:question.key,before:question.before,...createView(question,place)});
    return views.get(id);
  }

  return {
    send,viewOf,openFile,
    shelfOf:(question, jump) => comments.createShelf(targetOf(question),{jump}),
    hasContext:({before,files}) => !!before || files.length > 0,
    /** Takes the comments from the other views of the window, and closes what belongs to no open question. */
    sync() {
      for (const [key,target] of targets) {
        const question = getStore().find(key);
        if (question) target.set(getStore().answerOf(question).comments);
        else {
          target.close();
          targets.delete(key);
        }
      }
      for (const [id,{key}] of opened) if (!getStore().find(key)) drop(id);
      // The same question later in the chat has another message above it.
      for (const [id,view] of views) if (getStore().find(view.key)?.before !== view.before) {
        view.close();
        views.delete(id);
        reading.delete(view.key);
      }
    },
    /** The context above the answer, with a line between them that the user can move. */
    split(question, place, answer, size) {
      const view = viewOf(question,place),split = kit.split({top:view.box,bottom:answer,label:'Height of the question',size});
      split.classList.toggle('with-files',question.files.length > 0);
      return split;
    },
    /** While the form has the focus, ↑, ↓ and the page keys scroll the context, and Shift with ← or → opens another file. */
    readByKeys(box, view) {
      box.addEventListener('keydown',event => {
        const {key,target,shiftKey} = event;
        if (!view() || event.ctrlKey || event.altKey || event.metaKey || isInside(box,target,'textarea,input,.sash,.review-frame')) return;
        const page = view().page(),by = {ArrowLeft:-1,ArrowRight:1}[key];
        if (shiftKey && by) view().go(by);
        else {
          const height = page.clientHeight - 40,way = {ArrowUp:-56,ArrowDown:56,PageUp:-height,PageDown:height,Home:-page.scrollHeight,End:page.scrollHeight}[key];
          if (!way) return;
          page.scrollBy(0,way);
        }
        event.preventDefault();
        event.stopPropagation();
      },true);
    }
  };
};
