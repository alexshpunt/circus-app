// The comments of the user in the views of extensions. A comment outlives its tab, and also its extension: it goes
// with the message, and comes back when its document is shown again.
const createTarget = require('contents/target');
const {placeOf,findPlace} = require('contents/places');
const {coverTab,coverView,isOn} = require('extensions/plain-comments');

/**
 * viewers(): the viewers of files, see files/viewer.js.
 */
module.exports = function createComments({viewers,contents,panels}) {
  // The tabs of each extension, also after it went off: {name: [{root, notes}]}.
  const kept = new Map(),reviews = [];

  const isOpen = ({root,isOpen:own}) => own ? own() : root.isConnected;

  /** name: the extension. guard, guardAll: take the errors of a function, and of all functions in options. Returns {comments, remove()}. */
  function add({name,guard,guardAll},{open,knows,picture} = {}) {
    if (!kept.has(name)) kept.set(name,[]);
    const tabs = kept.get(name);
    const holder = mark => tabs.find(tab => isOpen(tab) && tab.notes.has(mark));
    const isKnown = mark => tabs.some(({notes}) => notes.has(mark));

    const review = {
      has:guard(mark => isKnown(mark) || !!knows?.(mark)),
      reveal:guard(mark => (holder(mark) || open(mark.artifact))?.notes.reveal(mark)),
      sync:guard(() => {for (const {notes} of tabs) notes.sync()}),
      picture:guard(marks => knows?.(marks[0]) && picture?.(marks))
    };
    reviews.push(review);
    const files = [],forget = [];
    // The message can have been sent while the extension was off.
    review.sync();

    return {
      remove() {
        reviews.splice(reviews.indexOf(review),1);
        for (const viewer of files.splice(0)) viewer.close();
        for (const stop of forget) stop();
      },
      comments:{
        /** Comments, drawings and the choice of an element on a view, see contents/index.js for the options and the result. */
        addContent:options => contents.add(guardAll(options)),
        /**
         * A place of the extension that collects comments, such as an answer, see contents/target.js. Give it as
         * `into` to addContent() or addFiles(), or as `beside` if the user chooses it in the window of a comment. Without it the
         * comments go into the message. close(): the place is gone, and
         * its comments with it.
         */
        createTarget(options) {
          const target = createTarget({...guardAll(options),format:contents.format}),stop = contents.collect(target);
          forget.push(stop);
          return {...target,close:stop};
        },
        /**
         * The user can put a comment on an answer in the chat into a target while targetOf(element) returns one for this part of the answer.
         * Returns {changed()}: call it when targetOf() has another result than before.
         */
        addRoute(targetOf) {
          forget.push(contents.addRoute(guard(targetOf)));
          return {changed:contents.reroute};
        },
        /** Goes to a comment of a target. Returns false when no open view shows it, such as one on a file. */
        reveal:contents.reveal,
        /**
         * The list of the comments of a target, as over the message field. jump(mark): goes to a comment.
         * Returns {element, update()}.
         */
        createShelf:(target, {jump}) => contents.createShelf({marks:target.marks,remove:target.remove,jump:guard(jump)}),
        /**
         * Shows files with comments in the box: {box, into, beside, bring()}. into, beside: a target, or a function that returns the
         * one of now or nothing, see changed() of addRoute(). bring() makes the box visible. The box has to be in
         * the page. place: of describe() in the window half, for the files of another chat. texts: [{name, text}] in
         * Markdown, which are in no file. They look as an answer in the chat. openFile({path, line}): shows a file that they
         * name, by default in this box. head: an element in place of the name of the file. shown(name) runs when another
         * file or text shows. Returns {open(name, {line}), reveal(mark), isBusy(), ready(), close()}. isBusy(): a comment is open.
         * ready() resolves when text() of the target can have the pictures of all its comments.
         */
        addFiles({box,into,beside,bring,place,texts = [],openFile,head,shown}) {
          const root = document.createElement('section'),{markup,create} = viewers();
          root.className = 'review-frame file-view';
          root.innerHTML = markup('<b class="review-file"></b>');
          box.append(root);
          const nowOf = target => typeof target === 'function' ? target() : target,targetNow = () => nowOf(into) ?? nowOf(beside);
          const title = root.querySelector('.review-file');
          if (head) title.replaceWith(head);
          const viewer = create({root,into,beside,place,openFile:openFile && guard(openFile),changed(file) {
            if (file) shown?.(file.name);
            Object.assign(title,{textContent:file?.name.split('/').at(-1) ?? '',title:file?.name ?? ''});
          },bring:bring && guard(bring),restore,isShown:() => root.getClientRects().length > 0});
          files.push(viewer);
          for (const {name,text} of texts) viewer.addText(name,text);
          function restore() {
            if (viewer.notes.isOn()) for (const mark of targetNow()?.documents.entries() ?? []) viewer.keep(mark);
          }
          restore();
          function close() {
            if (!files.includes(viewer)) return;
            files.splice(files.indexOf(viewer),1);
            viewer.close();
            root.remove();
          }
          return {
            open(path,options) {
              const file = viewer.docAt(path);
              if (!file) throw new Error(`There is no file "${path}"`);
              viewer.open(file,options);
            },
            reveal:viewer.reveal,isBusy:viewer.isBusy,ready:() => viewer.loadPictures(targetNow()?.documents.entries() ?? []),close
          };
        },
        /**
         * A tab with comments: {root, notes, isOpen()}. `notes` is from addContent(). isOpen(): the comments show there, by default
         * while the root is in the page.
         */
        addTab:tab => tabs.push(tab),
        /**
         * Gives the notes of a tab the comments on this document from closed tabs and from the draft.
         * again(note) puts a note on the document, restore(mark) makes one from the draft.
         */
        adopt(document,own,{again,restore}) {
          for (const tab of tabs) if (!isOpen(tab)) {
            const {annotations} = tab.notes;
            for (const note of annotations.filter(({doc}) => doc.name === document.name)) {
              annotations.splice(annotations.indexOf(note),1);
              note.row = null;
              // The document takes over the pictures that are in the draft.
              if (!note.doc.shot) own.annotations.push(again(note));
            }
          }
          for (const mark of own.documents.entries()) {
            if (mark.artifact === document.name && !isKnown(mark)) own.annotations.push(restore(mark));
          }
        },
        /** The place of a comment as data, and the comment back from it, see contents/places.js. */
        anchorOf:placeOf,
        restoreNote(documents,mark) {
          const document = documents.find(({name}) => name === mark.artifact);
          return document && findPlace(document,mark);
        }
      }
    };
  }
  /**
   * The automatic comments on a view or on one kind of tabs, see plain-comments.js. A content of the extension itself inside
   * of it keeps its own. name: the first tab, as a comment knows it. open(): opens a tab that the user has not opened since
   * the start. Returns {coverTab(tab), coverView(view), remove()}. Both covers return {shows(thing)}, or nothing if the whole box
   * is such a content.
   */
  function addPlain({name,open}) {
    const covered = [],holder = mark => covered.find(({notes}) => notes.has(mark));
    const review = {
      has:mark => !!holder(mark) || isOn(name,mark),
      reveal(mark) {
        if (!holder(mark)) open();
        holder(mark)?.notes.reveal(mark);
      },
      sync() {for (const {notes} of covered) notes.sync()},
      picture() {}
    };
    reviews.push(review);
    const add = cover => place => {
      if (place.box.classList.contains('takes-comments')) return;
      const comments = cover(place,{viewers,contents,panels});
      covered.push(comments);
      return comments;
    };
    return {
      coverTab:add(coverTab),coverView:add(coverView),
      remove() {
        reviews.splice(reviews.indexOf(review),1);
        for (const {stop} of covered) stop();
      }
    };
  }
  return {add,addPlain,reviews:() => reviews};
};
