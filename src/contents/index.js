// The views whose content takes comments. A view registers here and says how its content works. Somebody else, the
// annotator, puts the comments over it. The view does not know who that is. Without an annotator its calls do nothing,
// so a view has no condition for it.
const nothing = () => {},never = () => false;

const documents = {entries:() => [],commit:nothing,remove:nothing,unquote:nothing};

/** What a view gets while there is no annotator. An annotator gives the same parts for one content. */
const EMPTY = {
  notes:{isOn:never,active:() => null,dismissed:never,show:nothing,close:nothing,refresh:nothing,sync:nothing,has:never,reveal:nothing,
    place:nothing,showGone:nothing},
  drawing:{show:nothing,refresh:nothing,stop:nothing,reach:nothing,restore:() => null,load:nothing},
  passages:{pick:nothing,watch:nothing,isPicking:never},
  // The tools and Undo for the marks of a picture, a sound or a model.
  tools:{update:nothing,history:nothing},
  // The comments that the message or another place has.
  documents,
  show:nothing,isBusy:never,stop:nothing
};

module.exports = function createContents() {
  const contents = new Set(),followers = new Set(),targets = new Set(),shelves = new Set();
  // The list of the comments of each target. It can stand in a field.
  const lists = new Map();
  // chosenTarget: the one with the last field that had the cursor. None for the message field.
  let annotator,chosenTarget;

  /**
   * content:
   *   root              the view. Its `.review-bar` gets the buttons. Without one the user can only comment on selected text.
   *   bar               the bar in `.review-head` for the buttons, if the view has several. It has the drawing tools always.
   *   stage             the element with the documents
   *   room              where the window of a comment can stand, by default the stage
   *   before            the button of the bar that stands after those of the comments, by default none
   *   current()         the document that the user sees: {name, page, places}, see contents/places.js
   *   docs()            all documents, by default only the current one
   *   isShown()         whether the user sees the view
   *   open(note)        shows the view with the document of the comment. It returns false if the comment has no place yet.
   *   bring(note)       scrolls to the comment, by default to its element
   *   shows(note)       whether the document of the comment is in the view, by default yes
   *   repaint()         runs when the comments changed
   *   takesText         false: no comments on selected text and elements
   *   canPick(doc)      whether the user can select an element of this document, by default yes
   *   picked(value)     runs when the choice of an element starts and ends
   *   parts             a selector of more elements that the user can select
   *   isReady()         whether the content can take marks now, by default yes
   *   into              the target of all comments, see contents/target.js. By default a comment goes into the chosen field, see
   *                     choose().
   *   quoting()         runs before a quote of a comment goes to the message field
   *   changed()         runs when the annotator came or went. The view draws its documents again and puts back the comments of `notes.documents`.
   * Returns the comments of the view. They stay the same objects when the annotator comes or goes. `notes.isOn()` says
   * whether it is there. A view asks this before a press makes a mark. Without it the root has the class `no-comments`.
   * A view can lie in another one, such as a file in the tab of an extension. Then its own comments are the ones that work there:
   * the class `takes-comments` tells the view around it.
   */
  function add(content) {
    const annotations = [];
    let now = EMPTY;
    const through = part => Object.fromEntries(Object.keys(EMPTY[part]).map(name => [name,(...request) => now[part][name](...request)]));
    const notes = {...through('notes'),annotations,documents:through('documents')};
    const {isOn,show,close,refresh,place,dismissed} = notes,passages = through('passages');
    // The pages where the user can select text.
    const watched = new Map();
    const paint = () => content.root.classList.toggle('no-comments',!isOn());
    const entry = {root:content.root,
      attach() {
        now = annotator.annotate(content,annotations);
        paint();
        for (const [doc,page] of watched) if (doc.page === page && content.canPick?.(doc) !== false) now.passages.watch(doc);
      },
      detach() {
        now.stop();
        now = EMPTY;
        annotations.length = 0;
        paint();
      },
      keepTyped:() => now.keepTyped?.(),
      changed:() => content.changed?.()
    };
    contents.add(entry);
    content.root.classList.add('takes-comments');
    if (annotator) entry.attach();
    else paint();
    return {
      notes:Object.assign(notes,{thread:{place}}),
      drawing:{...through('drawing'),tools:through('tools')},
      passages:{...passages,watch(doc) {
        watched.set(doc,doc.page);
        passages.watch(doc);
      }},
      // What a view with marks of its own needs, such as a picture or a sound.
      review:{annotations,isOn,show,close,refresh,place,dismissed,documents:notes.documents,isActive:element => notes.active()?.target === element},
      /** After another document came into the view. */
      show:() => now.show(),
      /** A comment or a drawing is open, so it takes Esc first. */
      isBusy:() => now.isBusy(),
      remove() {
        if (!contents.delete(entry)) return;
        now.stop();
        if (![...contents].some(({root}) => root === entry.root)) entry.root.classList.remove('takes-comments');
      }
    };
  }

  function tell() {
    for (const run of followers) run(!!annotator);
    for (const entry of [...contents]) entry.changed();
    for (const shelf of [...shelves]) {
      if (shelf.element.isConnected) shelf.update();
      else shelves.delete(shelf);
    }
  }
  /** Keeps a place outside the message that has comments, see contents/target.js. Returns a function that forgets it. */
  function collect(target) {
    const refresh = () => annotator?.refreshChat?.();
    targets.add(target);
    target.documents.follow(refresh);
    refresh();
    return () => {
      targets.delete(target);
      lists.delete(target);
      if (chosenTarget === target) chosenTarget = undefined;
      refresh();
    };
  }
  const fieldOf = target => lists.get(target)?.element.closest('.draft-shell');
  const paintField = target => fieldOf(target)?.classList.toggle('gets-comments',target === chosenTarget);
  /**
   * New comments go into the field with the cursor. A press on a text takes the cursor away, so the last field stays chosen until
   * the user goes to another one. element: what got the focus.
   */
  function choose(element) {
    const field = element.matches('textarea,[contenteditable=true]') && element.closest('.draft-shell');
    if (!field) return;
    const before = chosenTarget;
    chosenTarget = [...targets].find(target => fieldOf(target) === field);
    if (chosenTarget === before) return;
    for (const target of [before,chosenTarget].filter(Boolean)) {
      paintField(target);
      target.choice(target === chosenTarget);
    }
  }
  /** The target of the chosen field, or nothing for the message. A field that the user cannot see or use now gets no comments. */
  function chosen() {
    const field = chosenTarget && fieldOf(chosenTarget);
    return field?.checkVisibility() && !field.closest('[inert]') ? chosenTarget : undefined;
  }
  const inFields = () => [...targets].filter(fieldOf);
  /**
   * Takes the comments that the user did not send yet out of all such places. Returns their text for the agent. A comment that
   * is still in its window goes to its place first.
   */
  function takeUnsent() {
    const texts = [];
    for (const entry of contents) entry.keepTyped();
    for (const target of targets) {
      const marks = target.marks();
      if (!marks.length) continue;
      texts.push(target.text(marks));
      marks.forEach(target.remove);
    }
    return texts;
  }
  /** The list of the comments of a target. It is empty without an annotator. jump(mark): goes to a comment. Returns {element, update()}. */
  function createShelf(target, {jump}) {
    const options = {marks:target.marks,remove:target.remove,jump};
    const element = document.createElement('div');
    let from,list;
    const shelf = {element,update() {
      shelves.add(shelf);
      paintField(target);
      if (from === annotator) return list?.update();
      from = annotator;
      list = annotator?.createShelf(options);
      element.replaceChildren(...list ? [list.element] : []);
    }};
    lists.set(target,shelf);
    shelf.update();
    return shelf;
  }
  /** Calls run(isOn) now and each time when the annotator comes or goes. For a view that registers only after its first comment. */
  function follow(run) {
    followers.add(run);
    run(!!annotator);
  }

  function checkFree() {
    if (annotator) throw new Error('The views have an annotator already');
  }
  /**
   * next.annotate(content, annotations) puts comments over a content and returns the parts of EMPTY. next.saved() gives the
   * comments that the message has, next.format(marks) their text for the agent, and next.createShelf(options) the list of the
   * comments in another place. next.commentStep(step) opens a comment on a step of the agent. next.refreshChat() runs when
   * chatMarks() changed, next.refresh() when another window changed the comments, and next.reveal(mark) goes to a comment and returns
   * whether a view shows it. The parts of a content can also
   * have keepTyped(), which adds the text of open windows to the comments. Returns a function that takes the annotator away.
   */
  function provide(next) {
    checkFree();
    annotator = next;
    for (const entry of contents) entry.attach();
    tell();
    return () => {
      if (annotator !== next) return;
      annotator = null;
      for (const entry of contents) entry.detach();
      tell();
    };
  }
  return {add,checkFree,provide,follow,collect,takeUnsent,createShelf,choose,chosen,inFields,
    /** The comments on the text of the chat that a target has, and the target of such a comment. */
    chatMarks:() => [...targets].flatMap(({documents}) => documents.entries()).filter(({artifact}) => !artifact),
    ownerOf:mark => [...targets].find(({documents}) => documents.entries().includes(mark)),
    reveal:mark => !!annotator?.reveal?.(mark),
    refresh:() => annotator?.refresh?.(),
    commentStep:step => annotator?.commentStep(step),saved:() => annotator?.saved() ?? [],format:marks => annotator?.format(marks) ?? ''};
};
module.exports.EMPTY = EMPTY;
