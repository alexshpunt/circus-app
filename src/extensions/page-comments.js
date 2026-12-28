// A real web page of an extension with comments and drawings on it, as in the Browser.
const createPageMarks = require('live-page/marks');
const pageScript = require('live-page/script');

// The answer to a question about a page in a chat without an agent.
const demoAnswer = () => 'This chat is a demo, so no agent reads the page. A chat with a real agent gets the comment with its message.';

function create(className,...children) {
  const box = Object.assign(document.createElement('div'),{className});
  box.append(...children);
  return box;
}

/**
 * webPages: see web-pages/index.js. comments: of the extension, see comments.js. name: how the agent knows the page.
 * options: those of webPages.connect(), and of connect() in api.js. Returns what webPages.connect() returns, and `notes`.
 */
module.exports = function connectPage({webPages,comments,name,isDemo},place,{comments:own,inside,aside,onState,onMessage,onSilent,onClose,...options}) {
  const {tab,nameOf = () => name,visit,uncover} = own,root = tab.box,docs = new Map();
  let {bar,stage} = own,doc = null,awaited = null,isOpen = true;
  const head = bar ? null : create('review-head',bar = create('review-bar'));
  if (head) {
    stage = create('review-stage site-stage');
    place.classList.add('site-place');
    place.replaceWith(stage);
    stage.append(place);
    root.prepend(head);
  }

  const page = webPages.connect(place,{...options,script:pageScript(inside),
    aside:() => !!aside?.() || marks.aside(),
    onState(state) {
      go(state.url && state.url !== 'about:blank' ? nameOf(state) : '',state.title);
      onState?.(state);
    },
    onMessage(message) {
      if ('own' in message) onMessage?.(message.own);
      else marks.take(message);
    },
    onSilent() {
      marks.lose();
      onSilent?.();
    },
    onClose() {
      leave();
      onClose?.();
    }});

  const pageOf = note => note.doc.host || note.doc;
  const content = comments.addContent({root,bar,stage,
    current:() => doc,docs:() => [...docs.values()],isShown:tab.isCurrent,isReady:() => !!doc && marks.isReady(),
    shows:note => pageOf(note) === doc,
    repaint:() => marks.share(),
    picked:value => marks.pick(value),
    open(note) {
      uncover?.();
      if (!tab.isCurrent()) tab.open();
      if (pageOf(note) === doc && marks.isReady()) return true;
      marks.showLater(note);
      if (pageOf(note) !== doc) visit?.(note.doc.name);
      return false;
    },
    bring:note => marks.bring(note),
    changed() {
      for (const entry of docs.values()) adopt(entry);
      content.show();
      content.notes.refresh();
    }});
  const {notes,drawing,passages:{pick,isPicking}} = content;
  const marks = createPageMarks({place,page,notes:() => notes,drawing:() => drawing,isPicking,stopPicking:() => pick(false),changed:content.show});

  const adopt = entry => comments.adopt(entry,notes,{again:note => marks.again(note,entry),restore:mark => marks.restore(entry,mark)});
  function docOf(name) {
    if (docs.has(name)) return docs.get(name);
    const entry = {name,answer:isDemo && demoAnswer,shots:drawing};
    marks.addSheet(entry);
    entry.page = entry.sheet;
    docs.set(name,entry);
    adopt(entry);
    return entry;
  }
  // Another address, also without a new page.
  function go(name,title) {
    const next = name ? docOf(name) : null;
    if (next) next.title = title || name;
    if (next === doc) return;
    pick(false);
    drawing.stop();
    notes.close();
    doc = next;
    marks.show(doc);
    if (!awaited || !notes.has(awaited)) return;
    notes.reveal(awaited);
    awaited = null;
  }
  /** The tab can open again with another page. It takes over the comments of this one. */
  function leave() {
    if (!isOpen) return;
    isOpen = false;
    // Keeps the text of an open comment.
    notes.close();
    content.remove();
    for (const {sheet} of docs.values()) sheet.remove();
    if (!head) return;
    head.remove();
    // Without a page it must not cover the tab.
    place.classList.remove('site-place');
    stage.replaceWith(place);
  }

  const shown = {...notes,reveal(mark) {
    // A tab that has just opened gets its comments with its page.
    if (notes.has(mark)) notes.reveal(mark);
    else awaited = mark;
  }};
  comments.addTab({root,notes:shown,isOpen:() => isOpen && root.isConnected});
  content.show();
  notes.refresh();
  return {...page,notes:shown,close() {
    page.close();
    leave();
  }};
};
