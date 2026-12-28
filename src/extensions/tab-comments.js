// Comments on a tab of an extension that does nothing for them itself. Its text can be selected, an element chosen, and
// the pen draws over all of it. The extension can draw its content again at any time, so each comment finds its words
// again. A comment without its words stays in the list.
const createNotes = require('document-review/notes');
const createPassages = require('document-review/passages');
const createGoneText = require('document-review/gone-text');
const {inPage} = require('files/again');
const {markOf,findPlace} = require('annotations/places');

/**
 * root: the empty frame of the tab. box: what the extension fills. name: the name of the tab for the agent.
 * open(): shows the tab. markup: the elements of a review, see files/viewer.js. Returns the notes.
 */
module.exports = function coverTab({root,box,name,open},{markup,feedback,snapshots,reviewThread,panels,Pop}) {
  root.innerHTML = markup();
  const find = selector => root.querySelector(selector);
  const stage = find('.review-stage'),inspect = find('.inspect'),page = document.createElement('div');
  page.className = 'review-page tab-page';
  page.tabIndex = 0;
  page.setAttribute('aria-label',name);
  page.append(box);
  stage.append(page);
  // The agent answers in the chat, not next to the tab.
  const doc = {name,page,scope:'Start',answer:false},gone = createGoneText(stage);
  // Where each comment was in the content that the page has now.
  const marks = new WeakMap();
  // A snapshot has its own picture and does not follow the content.
  const isOnText = note => !note.doc.shot && !note.strokes;

  const notes = createNotes({root,stage,counter:find('.review-count'),list:find('.review-list'),feedback,reviewThread,panels,Pop,
    shows:note => !note.lost && !note.doc.shot,
    repaint() {
      const active = notes.active();
      if (active && !marks.has(active) && isOnText(active)) marks.set(active,markOf(active));
      drawing.refresh();
      gone.refresh(active);
    },
    prepare(note) {
      passages.pick(false);
      if (panels.currentPane() !== root.id) open();
      if (note.lost) gone.show(note);
      drawing.reach(note);
      return !note.strokes;
    },
    bring:note => note.target.scrollIntoView({block:'center',inline:'nearest'})});
  const drawing = snapshots.create({root,current:() => doc,before:inspect,notes:() => notes,started:() => passages.pick(false)});
  const passages = createPassages({root,inspect,docs:() => [doc],current:() => doc,notes,panels,Pop});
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
    if (notes.active()?.lost) gone.show(notes.active());
    if (notes.active()) notes.thread.place();
  }
  const changes = new MutationObserver(follow);
  changes.observe(box,{childList:true,characterData:true,subtree:true});

  // Comments from an earlier start of the window.
  for (const mark of feedback.documents.entries()) {
    if (mark.artifact !== name) continue;
    const note = findPlace(doc,mark);
    notes.annotations.push(note);
    if (!isOnText(note)) continue;
    marks.set(note,mark);
    settle(note);
  }
  drawing.show();
  notes.refresh();
  return {
    notes,
    stop() {
      changes.disconnect();
      passages.stop();
      notes.stop();
    }
  };
};
