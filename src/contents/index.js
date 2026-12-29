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
  const contents = new Set(),followers = new Set(),targets = new Set(),shelves = new Set(),routes = new Set();
  let annotator;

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
   *   into              where the comments go, see contents/target.js. By default into the message. It can be a function that
   *                     returns the target of now, or nothing. reroute() asks it again.
   *   beside            a target that the user can choose for a comment that else goes into the message, such as an answer.
   *                     It can be a function too.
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
    let into,beside;
    const nowOf = place => typeof place === 'function' ? place() : place;
    const entry = {root:content.root,
      attach() {
        into = nowOf(content.into);
        beside = nowOf(content.beside);
        now = annotator.annotate({...content,into,beside},annotations);
        paint();
        for (const [doc,page] of watched) if (doc.page === page && content.canPick?.(doc) !== false) now.passages.watch(doc);
      },
      detach() {
        now.stop();
        now = EMPTY;
        annotations.length = 0;
        paint();
      },
      reroute() {
        if (!annotator || nowOf(content.into) === into && nowOf(content.beside) === beside) return;
        // What the user began to write belongs to the place that the window named.
        entry.keepTyped();
        entry.detach();
        entry.attach();
        entry.changed();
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
      refresh();
    };
  }
  /** Asks again where the comments go, for example after a question got its answer. */
  function reroute() {
    for (const entry of [...contents]) entry.reroute();
  }
  /**
   * The user can put a comment on an answer in the chat into a target while targetOf(element) returns one for this part of it.
   * Returns a function that ends this.
   */
  function addRoute(targetOf) {
    routes.add(targetOf);
    reroute();
    return () => {
      routes.delete(targetOf);
      reroute();
    };
  }
  const targetAt = element => [...routes].map(targetOf => targetOf(element)).find(Boolean);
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
  /** The list of the comments of such a place. It is empty without an annotator. Returns {element, update()}. */
  function createShelf(options) {
    const element = document.createElement('div');
    let from,list;
    const shelf = {element,update() {
      shelves.add(shelf);
      if (from === annotator) return list?.update();
      from = annotator;
      list = annotator?.createShelf(options);
      element.replaceChildren(...list ? [list.element] : []);
    }};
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
  return {add,checkFree,provide,follow,collect,takeUnsent,createShelf,addRoute,reroute,targetAt,
    /** The comments on the text of the chat that a target has, and the target of such a comment. */
    chatMarks:() => [...targets].flatMap(({documents}) => documents.entries()).filter(({artifact}) => !artifact),
    ownerOf:mark => [...targets].find(({documents}) => documents.entries().includes(mark)),
    reveal:mark => !!annotator?.reveal?.(mark),
    refresh:() => annotator?.refresh?.(),
    commentStep:step => annotator?.commentStep(step),saved:() => annotator?.saved() ?? [],format:marks => annotator?.format(marks) ?? ''};
};
module.exports.EMPTY = EMPTY;
