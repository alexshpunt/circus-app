// What a content tells about the places of its comments. The comments know no kind of content by its name.
// A content sets `doc.places`. All of it is optional, and without it the comments use the text and the elements of the page:
//   of(note)          the place as data that only the content reads. A note can also have it ready in `note.place`.
//   words(note)       the place in words when the user quotes it in the message, if they are not the quote of the note
//   facts(note)       what the message must know of the place, because it does not read the place itself:
//                     {order, still, about}. `order` is a number: the comments of one content go to the agent in this order.
//                     `still` names the picture, if the content has several. `about` is a line for the agent.
//   isUnseen(note)    the agent cannot see this place in the file, so a quote takes the picture with it
//   find(mark, note)  the comment at its place in the content of now, or null. `note` is the comment that waits for it.
//   shows(note)       whether the user sees its place now
//   reach(note)       opens the part of the content with the place
//   bring(note)       scrolls to it
//   picture(marks)    {name, url}: a picture of the places for the agent
//   holds(element)    whether a press on this element keeps the comment open
//   surface(part), part()  what the pen draws on, and the part of the content that shows now
// More of a document, also optional:
//   scope             where a comment belongs that has no title before it
//   parts             a selector of more elements of this document that the user can select
//   textOf(range)     the text of a range or an element, if the page itself does not have it in the right form
//   hasPen            the content itself takes the lines of the pen, so its drawing tools always show
//   takesMany         the user often writes several comments in a row, so a narrow window stays at the content after each one
// A note can say where its menu stands with `around(writing)`, see menu-place.js of the annotator.

// The steps from the page to a node. A comment must not keep nodes: they are gone after a restart.
function pathTo(page,node) {
  const steps = [];
  while (node !== page) {
    const parent = node.parentNode;
    steps.unshift(Array.prototype.indexOf.call(parent.childNodes,node));
    node = parent;
  }
  return steps;
}
function placeInPage({doc:{page},target,range}) {
  const place = {target:pathTo(page,target)};
  if (range) {
    place.start = [pathTo(page,range.startContainer),range.startOffset];
    place.end = [pathTo(page,range.endContainer),range.endOffset];
  }
  return place;
}

/** The place of a comment as data. Of a comment whose content is gone, only the old place is known. */
const placeOf = note => note.lost || note.place || (note.doc.places?.of ?? placeInPage)(note);

// The agent gets whole lines, and the words if the user marked only a part of them.
const codeOf = note => note.code !== undefined && {code:note.code,words:!!note.range};

/** The place in words for the agent. */
const wordsOf = note => note.doc.places?.words?.(note) ?? note.quote;

const factsOf = note => note.doc.places?.facts?.(note);

/** A quote of the place for the message field. */
const quoteOf = note => ({artifact:note.doc.name,scope:note.pin ? [note.when,'Mark ' + note.number].filter(Boolean).join(' · ') : note.scope,quote:wordsOf(note),
  ...codeOf(note),...(note.doc.places?.isUnseen?.(note) && {anchor:placeOf(note),...factsOf(note)})});

// A file can be open in an answer and in the side panel at the same time. Only the sending view needs the source.
const inline = new WeakSet();

/** The comment as the message keeps it. `disk`: its view finds its place before it has the file. `thing`: see extensions/plain-comments.js. */
function markOf(note) {
  const view = note.doc.host || note.doc;
  const mark = {artifact:note.doc.name,disk:view.disk,thing:view.thing,
    picture:!!(note.pin || note.strokes) && !!note.doc.places?.picture,passage:note.passage,scope:note.scope,quote:note.quote,
    ...codeOf(note),...factsOf(note),anchor:placeOf(note)};
  // Drawings copy the fields into an existing mark. They keep the same anchor.
  if (view.page?.closest?.('#chat') && mark.anchor instanceof Object) inline.add(mark.anchor);
  return mark;
}

/** The comment of a mark on the text or on an element of a page. Its range is missing if the text is another one now. */
function noteInPage(doc,mark) {
  const {target,start,end} = mark.anchor;
  const resolve = path => path.reduce((node,index) => node?.childNodes[index],doc.page);
  const note = {doc,mark,quote:mark.quote,scope:mark.scope,target:resolve(target) || doc.page,text:mark.sent ? '' : mark.comment,messages:[]};
  const from = start && resolve(start[0]),to = end && resolve(end[0]);
  if (!from || !to) return note;
  const range = new Range();
  range.setStart(from,Math.min(start[1],from.length ?? from.childNodes.length));
  range.setEnd(to,Math.min(end[1],to.length ?? to.childNodes.length));
  // The quote has the line breaks of the page, the range does not.
  const plain = text => text.replace(/\s/g,'');
  if (plain(range.toString()) === plain(mark.quote)) note.range = range;
  return note;
}

/**
 * The comment of a mark at its place in the document, or null. A drawing brings its own picture, so each content has it.
 * inPage(doc, mark): finds a place in the text of a page that can have changed.
 */
function findPlace(doc,mark,{note = {},inPage = noteInPage} = {}) {
  if (mark.anchor.shot) return doc.shots.restore(doc,mark);
  if (doc.places?.find) return doc.places.find(mark,note);
  return mark.anchor.target ? inPage(doc,mark) : null;
}

module.exports = {isInline:mark => inline.has(mark.anchor),placeOf,quoteOf,markOf,noteInPage,findPlace};
