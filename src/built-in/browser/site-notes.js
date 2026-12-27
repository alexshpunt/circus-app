// Comments and drawings on a real web page.

// The answer to a question about a page in a chat without an agent.
const demoAnswer = () => 'This chat is a demo, so no agent reads the page. A chat with a real agent gets the comment with its message.';

/** page: the web page of the tab. visit: opens an address in it. showPage: brings the page back when something else covers it. comments: see addComments() of circus. */
module.exports = function createSiteNotes({tab,place,inspect,page,visit,showPage,comments,isDemo}) {
  const root = tab.box,answer = isDemo && demoAnswer;
  const find = selector => root.querySelector(selector),docs = new Map();
  let doc = null,picking = false,awaited = null;

  const pageOf = note => note.doc.host || note.doc;
  const notes = comments.createNotes({root,stage:find('.site-stage'),counter:find('.review-count'),list:find('.review-list'),
    shows:note => pageOf(note) === doc,
    repaint() {
      drawing.refresh();
      marks.share();
    },
    prepare(note) {
      showPage();
      pick(false);
      if (!tab.isCurrent()) tab.open();
      if (pageOf(note) !== doc || !marks.isReady()) {
        marks.showLater(note);
        if (pageOf(note) !== doc) visit(note.doc.name);
        return false;
      }
      drawing.reach(note);
      if (!note.strokes) return true;
      note.target.scrollIntoView({block:'nearest'});
      return false;
    },
    bring:note => marks.bring(note)});
  const drawing = comments.createDrawing({root,current:() => marks.isReady() ? doc : null,into:find('.note-bar'),notes:() => notes,started:() => pick(false)});
  const marks = comments.createPageMarks({place,page,notes:() => notes,drawing:() => drawing,isPicking:() => picking,stopPicking:() => pick(false),changed:drawBar});

  function pick(value) {
    if (value === picking) return;
    picking = value;
    root.classList.toggle('picking',value);
    inspect.setAttribute('aria-pressed',String(value));
    if (value) {
      drawing.stop();
      notes.close();
    }
    marks.pick(value);
  }
  inspect.onclick = () => pick(!picking);
  root.addEventListener('keydown',event => {
    if (!picking || event.key !== 'Escape' || event.isComposing) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    pick(false);
  },true);
  new MutationObserver(() => {if (root.hidden) pick(false)}).observe(root,{attributes:true,attributeFilter:['hidden']});

  function docOf(name) {
    if (docs.has(name)) return docs.get(name);
    const entry = {name,answer,shots:drawing};
    marks.addSheet(entry);
    entry.page = entry.sheet;
    docs.set(name,entry);
    comments.adopt(entry,notes,{again:note => marks.again(note,entry),restore:mark => marks.restore(entry,mark)});
    return entry;
  }
  function drawBar() {
    inspect.disabled = !marks.isReady() || !doc;
    drawing.show();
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
    drawBar
  };
};
