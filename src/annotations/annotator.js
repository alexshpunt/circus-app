// Comments over one content (contents/index.js): the buttons in the bar of its view, the list, the window, the pen, selected
// text and the choice of an element. What a content can do about its places is in places.js.
const createNotes = require('document-review/notes');
const createPassages = require('document-review/passages');
const createGoneText = require('document-review/gone-text');

function element(html) {
  const box = document.createElement('template');
  box.innerHTML = html;
  return box.content.firstElementChild;
}

/** A view without a bar has no pen. */
const NO_PEN = {show() {},refresh() {},stop() {},reach() {},remove() {},restore:() => null,tools:{update() {},history() {}}};

module.exports = ({feedback,reviewThread,snapshots,Pop,composerIcon}) => function annotate(content,annotations) {
  const {root,stage,current,isShown,docs = () => [current()].filter(Boolean),takesText = true,into = feedback} = content;
  const inspect = takesText && element(`<button class="inspect" aria-pressed="false" aria-label="Select element" title="Select an element to annotate (Esc to cancel)">${composerIcon('select')}<span class="inspect-name">Select element</span></button>`);
  const counter = element(`<button class="review-count" aria-expanded="false" title="Annotations">${composerIcon('prompt')}<span></span></button>`);
  const list = element('<div class="review-list" hidden aria-label="Annotations"></div>');
  const bar = root.querySelector('.review-head .review-bar'),controls = [inspect,counter].filter(Boolean);
  bar?.append(...controls);
  bar?.closest('.review-head').after(list);

  const gone = createGoneText(stage);
  // A comment on a picture of a document belongs to the places of that document.
  const placesOf = ({doc}) => (doc.host || doc).places;
  const notes = createNotes({root,stage:content.room ?? stage,counter,list,annotations,feedback:into,reviewThread,Pop,isShown,
    shows:note => !note.waiting && !note.lost && (content.shows?.(note) ?? true),
    repaint() {
      content.repaint?.();
      drawing.refresh();
      gone.refresh(notes.active());
    },
    prepare(note) {
      passages?.pick(false);
      if (content.open(note) === false) return false;
      if (note.lost) gone.show(note);
      placesOf(note)?.reach?.(note);
      drawing.reach(note);
      if (!note.strokes) return true;
      note.target.scrollIntoView({block:'nearest'});
      return false;
    },
    bring(note) {
      const {target} = note,places = placesOf(note);
      if (places?.bring && !note.lost) return places.bring(note);
      if (content.bring) return content.bring(note);
      const details = target.closest('details');
      if (details) details.open = true;
      target.scrollIntoView({block:'center',inline:'nearest'});
    },
    // The number of a drawing keeps its comment open.
    stays:({target},active) => current()?.places?.holds?.(target) ||
      active?.pin && (target === active.target || active.band?.contains(target))});
  const drawing = !bar ? NO_PEN : snapshots.create({root,current:() => content.canDraw?.() === false ? null : current(),before:controls[0],
    notes:() => notes,started:() => passages?.pick(false)});
  const passages = !takesText ? null : createPassages({root,inspect,docs,current,notes,isShown,Pop,picked:content.picked});

  return {
    notes:{...notes,place:notes.thread.place,showGone(note) {
      gone.show(note);
      notes.thread.place();
    }},
    drawing,passages:passages || {pick() {},watch() {},isPicking:() => false},
    tools:drawing.tools,documents:notes.documents,
    show() {
      if (inspect) inspect.hidden = content.canPick?.(current()) === false;
      drawing.show();
    },
    isBusy:() => !!notes.active() || !!passages && passages.isPicking() || !!root.querySelector('.drawing'),
    stop() {
      notes.close();
      passages?.pick(false);
      drawing.remove();
      passages?.stop();
      notes.stop();
      gone.remove();
      for (const part of [...controls,list]) part.remove();
    }
  };
};
