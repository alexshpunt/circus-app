// Comments on what an extension shows and that does nothing for them itself: a tab, or a view next to the message field.
// The extension can draw its content again at any time, so each comment finds its words again. A comment without its
// words stays.
const {inPage} = require('files/again');
const {markOf,findPlace} = require('contents/places');

/** content: for contents.add(), without its document. page: has the words. box: what the extension fills. Returns {notes, stop()}. */
function cover({page,box,name,...content},contents) {
  // The agent answers in the chat, not next to the content.
  const doc = {name,page,scope:'Start',answer:false};
  // Where each comment was in the content that the page has now.
  const marks = new WeakMap();
  // A snapshot has its own picture and does not follow the content.
  const isOnText = note => !note.doc.shot && !note.strokes;

  const comments = contents.add({...content,current:() => doc,
    shows:note => !note.doc.shot,
    changed:restore,
    repaint() {
      const active = notes.active();
      if (active && !marks.has(active) && isOnText(active)) marks.set(active,markOf(active));
    }});
  const {notes,drawing,passages} = comments;
  doc.shots = drawing;
  passages.watch(doc);

  function settle(note) {
    const mark = marks.get(note),found = inPage(doc,mark);
    if (found.lost) return void Object.assign(note,{lost:mark.anchor,range:null,target:page});
    Object.assign(note,{lost:null,range:found.range,target:found.target});
    marks.set(note,markOf(note));
  }
  function follow() {
    const known = new Set([...notes.annotations,notes.active()].filter(note => note && marks.has(note)));
    if (!known.size) return;
    for (const note of known) settle(note);
    notes.refresh();
    if (notes.active()?.lost) notes.showGone(notes.active());
    else notes.thread.place();
  }
  const changes = new MutationObserver(follow);
  changes.observe(box,{childList:true,characterData:true,subtree:true});

  // Comments from an earlier start of the window.
  function restore() {
    for (const mark of notes.documents.entries()) {
      if (mark.artifact !== name) continue;
      const note = findPlace(doc,mark);
      notes.annotations.push(note);
      if (!isOnText(note)) continue;
      marks.set(note,mark);
      settle(note);
    }
    comments.show();
    notes.refresh();
  }
  restore();
  return {
    notes,
    stop() {
      changes.disconnect();
      comments.remove();
    }
  };
}

/**
 * All tools for comments, also Select element and the pen. root: the empty frame of the tab. box: what the extension
 * fills. name: the name of the tab for the agent. open(): shows the tab. viewers(): the viewers of files, see
 * files/viewer.js. A window without the side panel has none.
 */
function coverTab({root,box,name,open},{viewers,contents,panels}) {
  root.innerHTML = viewers().markup();
  const stage = root.querySelector('.review-stage'),page = document.createElement('div');
  page.className = 'review-page tab-page';
  page.tabIndex = 0;
  page.setAttribute('aria-label',name);
  page.append(box);
  stage.append(page);
  const isShown = () => panels.currentPane() === root.id;
  return cover({root,stage,page,box,name,isShown,open() {
    if (!isShown()) open();
  }},contents);
}

/** A view is too small for buttons, so only its text takes comments. root: the frame around the box. room: where the window of a comment can stand. */
function coverView({root,box,name,room},{contents}) {
  box.tabIndex = -1;
  return cover({root,stage:root,room,page:box,box,name,isShown:() => root.getClientRects().length > 0,open() {}},contents);
}
module.exports = {coverTab,coverView};
