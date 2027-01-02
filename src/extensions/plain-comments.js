// Comments on what an extension shows and that does nothing for them itself: a tab, or a view next to the message field.
// The extension can draw its content again at any time, so each comment finds its words again. A comment without its
// words stays.
// A tab can show several things in turn, such as one of many terminals. Each thing is a document of its own, so a comment
// stays with its thing.
const {inPage} = require('files/again');
const {markOf,findPlace} = require('contents/places');

const LOADS = 2000; // ms, the longest wait for the words of a thing that the tab has just opened

/** The name of the document that shows this thing, or of the tab itself. The agent reads it. */
const nameOf = (tab,thing) => thing ? `${tab} · ${thing.name}` : tab;

/** Tells whether a comment belongs to this tab or view. */
const isOn = (name,{artifact,thing}) => artifact === nameOf(name,thing);

/**
 * content: for contents.add(), without its documents. page: has the words. box: what the extension fills. show(): makes it
 * visible. thing: what it shows first, {id, name}. isOnly: it never shows another one. goTo(id): shows another thing, or without an ID the content without one.
 * Returns {notes, shows(thing), stop()}.
 */
function cover({page,box,name,show,thing:first,isOnly,goTo,...content},contents) {
  const docs = new Map();
  // Where each comment was in the content that the page has now.
  const marks = new WeakMap();
  // A snapshot has its own picture and does not follow the content.
  const isOnText = note => !note.doc.shot && !note.strokes;
  const hostOf = ({doc}) => doc.host ?? doc;
  let doc,awaited;

  function docOf(thing) {
    if (!docs.has(thing?.id)) {
      // The agent answers in the chat, not next to the content.
      docs.set(thing?.id,{page,scope:thing ? '' : 'Start',answer:false,thing});
    }
    // A thing can get another name.
    return Object.assign(docs.get(thing?.id),{name:nameOf(name,thing),thing});
  }
  doc = docOf(first);

  const comments = contents.add({...content,current:() => doc,
    shows:note => !note.doc.shot && note.doc === doc,
    open(note) {
      show();
      if (hostOf(note) === doc) return true;
      goTo?.(hostOf(note).thing?.id);
      if (!isOnText(note)) return true;
      if (hostOf(note) !== doc) {
        // The thing itself is gone. The comment opens without its words.
        lose(note);
        return true;
      }
      settle(note);
      if (note.lost) wait(note);
      return !note.lost;
    },
    changed:restore,
    repaint() {
      const active = notes.active();
      if (active && !marks.has(active) && isOnText(active)) marks.set(active,markOf(active));
    }});
  const {notes,drawing,passages} = comments;
  for (const each of docs.values()) each.shots = drawing;
  passages.watch(doc);

  function lose(note) {
    Object.assign(note,{lost:marks.get(note).anchor,range:null,target:page});
  }
  function settle(note) {
    const found = inPage(doc,marks.get(note));
    if (found.lost) return lose(note);
    Object.assign(note,{lost:null,range:found.range,target:found.target});
    marks.set(note,markOf(note));
  }
  /** Opens a comment when its words are there, and at the latest without them. */
  function wait(note) {
    clearTimeout(awaited?.timer);
    awaited = {note,timer:setTimeout(open,LOADS)};
  }
  function open() {
    const {note,timer} = awaited;
    clearTimeout(timer);
    awaited = null;
    if (notes.annotations.includes(note)) notes.show(note,true);
  }
  function follow() {
    const known = new Set([...notes.annotations,notes.active()].filter(note => note?.doc === doc && marks.has(note)));
    if (!known.size) return;
    for (const note of known) settle(note);
    notes.refresh();
    if (awaited && !awaited.note.lost) open();
    else if (notes.active()?.lost) notes.showGone(notes.active());
    else notes.thread.place();
  }
  const changes = new MutationObserver(follow);
  changes.observe(box,{childList:true,characterData:true,subtree:true});

  /** Runs when the tab shows another thing. Its content can come later. */
  function shows(thing) {
    const next = docOf(thing);
    next.shots = drawing;
    if (next === doc) return;
    clearTimeout(awaited?.timer);
    awaited = null;
    passages.pick(false);
    drawing.stop();
    notes.close();
    doc = next;
    comments.show();
    notes.refresh();
    queueMicrotask(follow);
  }

  // Comments from an earlier start of the window.
  function restore() {
    for (const mark of notes.documents.entries()) {
      if (!isOn(name,mark) || isOnly && mark.thing?.id !== first.id) continue;
      const own = docs.get(mark.thing?.id) ?? docOf(mark.thing);
      own.shots = drawing;
      const note = findPlace(own,mark);
      notes.annotations.push(note);
      if (!isOnText(note)) continue;
      marks.set(note,mark);
      if (own === doc) settle(note);
    }
    comments.show();
    notes.refresh();
  }
  restore();
  return {
    notes,shows,
    stop() {
      clearTimeout(awaited?.timer);
      changes.disconnect();
      comments.remove();
    }
  };
}

/**
 * All tools for comments, also Select element and the pen. root: the empty frame of the tab. box: what the extension
 * fills. bar: that of the tab itself, which gets the buttons. Without it they have a bar of their own. before: the button
 * of bar that stands after them. isBarBelow: it stands below the content. name: the name of the tab for the agent. open(): shows the tab. thing, isOnly, goTo(id): see cover(). viewers(): the viewers of files, see
 * files/viewer.js. A window without the side panel has none.
 */
function coverTab({root,box,bar,before,isBarBelow,name,open,thing,isOnly,goTo},{viewers,contents,panels}) {
  root.innerHTML = viewers().markup();
  if (bar) {
    bar.classList.add('review-bar');
    root.querySelector('.review-bar').replaceWith(bar);
  }
  if (isBarBelow) {
    root.classList.add('bar-below');
    root.append(root.querySelector('.review-head'));
  }
  const stage = root.querySelector('.review-stage'),page = document.createElement('div');
  page.className = 'review-page tab-page';
  page.tabIndex = 0;
  page.setAttribute('aria-label',name);
  page.append(box);
  stage.append(page);
  const isShown = () => panels.currentPane() === root.id;
  return cover({root,stage,page,box,before,name,thing,isOnly,goTo,isShown,show() {
    if (!isShown()) open();
  }},contents);
}

/** A view is too small for buttons, so only its text takes comments. root: the frame around the box. room: where the window of a comment can stand. */
function coverView({root,box,name,room},{contents}) {
  box.tabIndex = -1;
  return cover({root,stage:root,room,page:box,box,name,isShown:() => root.getClientRects().length > 0,show() {}},contents);
}
module.exports = {coverTab,coverView,isOn};
