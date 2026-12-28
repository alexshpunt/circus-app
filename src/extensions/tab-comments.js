// Comments on a tab of an extension that does nothing for them itself. Its text can be selected, an element chosen, and
// the pen draws over all of it. The extension can draw its content again at any time, so each comment finds its words
// again. A comment without its words stays in the list.
const {inPage} = require('files/again');
const {markOf,findPlace} = require('annotations/places');

/**
 * root: the empty frame of the tab. box: what the extension fills. name: the name of the tab for the agent.
 * open(): shows the tab. markup: the elements of a review, see files/viewer.js. Returns the notes.
 */
module.exports = function coverTab({root,box,name,open},{markup,contents,panels}) {
  root.innerHTML = markup();
  const find = selector => root.querySelector(selector);
  const stage = find('.review-stage'),page = document.createElement('div');
  page.className = 'review-page tab-page';
  page.tabIndex = 0;
  page.setAttribute('aria-label',name);
  page.append(box);
  stage.append(page);
  // The agent answers in the chat, not next to the tab.
  const doc = {name,page,scope:'Start',answer:false};
  // Where each comment was in the content that the page has now.
  const marks = new WeakMap();
  // A snapshot has its own picture and does not follow the content.
  const isOnText = note => !note.doc.shot && !note.strokes;

  const comments = contents.add({root,stage,current:() => doc,isShown:() => panels.currentPane() === root.id,
    shows:note => !note.doc.shot,
    changed:restore,
    repaint() {
      const active = notes.active();
      if (active && !marks.has(active) && isOnText(active)) marks.set(active,markOf(active));
    },
    open() {
      if (panels.currentPane() !== root.id) open();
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
};
