// The views whose content takes comments. A view registers here and says how its content works. Somebody else, the
// annotator, puts the comments over it. The view does not know who that is. Without an annotator its calls do nothing,
// so a view has no condition for it.
const nothing = () => {},never = () => false;

const documents = {entries:() => [],commit:nothing,remove:nothing,unquote:nothing};

/** What a view gets while there is no annotator. An annotator gives the same parts for one content. */
const EMPTY = {
  notes:{active:() => null,dismissed:never,show:nothing,close:nothing,refresh:nothing,sync:nothing,has:never,reveal:nothing,
    place:nothing,showGone:nothing},
  drawing:{show:nothing,refresh:nothing,stop:nothing,reach:nothing,restore:() => null},
  passages:{pick:nothing,watch:nothing,isPicking:never},
  tools:null,
  // The comments that the message or another place has.
  documents,
  // What a view with marks of its own needs, such as a picture or a sound.
  review:{annotations:[],show:nothing,close:nothing,refresh:nothing,place:nothing,isActive:never,dismissed:never,documents},
  show:nothing,isBusy:never,stop:nothing
};

module.exports = function createContents() {
  const contents = new Set();
  let annotator;

  /**
   * content:
   *   root              the view. Its `.review-bar` gets the buttons.
   *   stage             the element with the documents
   *   current()         the document that the user sees: {name, page, places}, see annotations/places.js
   *   docs()            all documents, by default only the current one
   *   isShown()         whether the user sees the view
   *   open(note)        shows the view with the document of the comment. It returns false if the comment has no place yet.
   *   bring(note)       scrolls to the comment, by default to its element
   *   shows(note)       whether the document of the comment is in the view, by default yes
   *   repaint()         runs when the comments changed
   *   takesText         false: no comments on selected text and elements
   *   canPick(doc)      whether the user can select an element of this document, by default yes
   *   picked(value)     runs when the choice of an element starts and ends
   *   canDraw()         whether the pen can draw now, by default yes
   *   into              where the comments go, see annotations/target.js. By default into the message.
   *   changed()         runs when the annotator came or went. The view draws its documents again and puts back the comments of `notes.documents`.
   * Returns the comments of the view. They stay the same objects when the annotator comes or goes.
   */
  function add(content) {
    const annotations = [];
    let now = EMPTY;
    const through = part => Object.fromEntries(Object.keys(EMPTY[part]).map(name => [name,(...request) => now[part][name](...request)]));
    const notes = {...through('notes'),annotations,documents:through('documents')};
    const entry = {
      attach() {
        now = annotator(content,annotations);
      },
      detach() {
        now.stop();
        now = EMPTY;
        annotations.length = 0;
      },
      changed:() => content.changed?.()
    };
    contents.add(entry);
    if (annotator) entry.attach();
    return {
      notes:Object.assign(notes,{thread:{place:notes.place}}),
      drawing:Object.defineProperty(through('drawing'),'tools',{get:() => now.tools}),
      passages:through('passages'),
      review:() => now.review,
      /** After another document came into the view. */
      show:() => now.show(),
      /** A comment or a drawing is open, so it takes Esc first. */
      isBusy:() => now.isBusy(),
      remove() {
        if (contents.delete(entry)) now.stop();
      }
    };
  }

  /** next(content, annotations): puts comments over a content and returns the parts of EMPTY. Returns a function that takes it away. */
  function provide(next) {
    if (annotator) throw new Error('The views have an annotator already');
    annotator = next;
    for (const entry of contents) entry.attach();
    for (const entry of contents) entry.changed();
    return () => {
      if (annotator !== next) return;
      annotator = null;
      for (const entry of contents) entry.detach();
      for (const entry of contents) entry.changed();
    };
  }
  return {add,provide};
};
