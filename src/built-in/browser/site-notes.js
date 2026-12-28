// Comments and drawings on a real web page.

// The answer to a question about a page in a chat without an agent.
const demoAnswer = () => 'This chat is a demo, so no agent reads the page. A chat with a real agent gets the comment with its message.';

/** page: the web page of the tab. visit: opens an address in it. showPage: brings the page back when something else covers it. comments: see addComments() of circus. */
module.exports = function createSiteNotes({tab,place,page,visit,showPage,comments,isDemo}) {
  const root = tab.box,answer = isDemo && demoAnswer;
  const find = selector => root.querySelector(selector),docs = new Map();
  let doc = null,awaited = null;

  const pageOf = note => note.doc.host || note.doc;
  const content = comments.addContent({root,bar:find('.note-bar'),stage:find('.site-stage'),
    current:() => doc,docs:() => [...docs.values()],isShown:tab.isCurrent,isReady:() => !!doc && marks.isReady(),
    shows:note => pageOf(note) === doc,
    repaint:() => marks.share(),
    picked:value => marks.pick(value),
    open(note) {
      showPage();
      if (!tab.isCurrent()) tab.open();
      if (pageOf(note) === doc && marks.isReady()) return true;
      marks.showLater(note);
      if (pageOf(note) !== doc) visit(note.doc.name);
      return false;
    },
    bring:note => marks.bring(note),
    changed() {
      for (const entry of docs.values()) adopt(entry);
      content.show();
      notes.refresh();
    }});
  const {notes,drawing,passages:{pick,isPicking}} = content;
  const marks = comments.createPageMarks({place,page,notes:() => notes,drawing:() => drawing,isPicking,stopPicking:() => pick(false),changed:content.show});

  const adopt = entry => comments.adopt(entry,notes,{again:note => marks.again(note,entry),restore:mark => marks.restore(entry,mark)});
  function docOf(name) {
    if (docs.has(name)) return docs.get(name);
    const entry = {name,answer,shots:drawing};
    marks.addSheet(entry);
    entry.page = entry.sheet;
    docs.set(name,entry);
    adopt(entry);
    return entry;
  }
  return {
    aside:marks.aside,
    notes:{...notes,reveal(mark) {
      // A tab that has just opened gets its comments with its page.
      if (notes.has(mark)) notes.reveal(mark);
      else awaited = mark;
    }},
    // Another address, also without a new page.
    go(name,title) {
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
    },
    take:marks.take,
    lose:marks.lose,
    drawBar:content.show
  };
};
