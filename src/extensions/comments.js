// The comments of the user in the views of extensions. A comment outlives its tab, and also its extension: it goes
// with the message, and comes back when its document is shown again.
const createPageMarks = require('live-page/marks');
const insideSource = require('live-page/source');
const createTarget = require('contents/target');
const {placeOf,findPlace} = require('contents/places');
const {coverTab,coverView} = require('extensions/plain-comments');

/**
 * viewers(): the viewers of files, see files/viewer.js.
 */
module.exports = function createComments({viewers,contents,panels}) {
  // The tabs of each extension, also after it went off: {name: [{root, notes}]}.
  const kept = new Map(),reviews = [];

  /** name: the extension. guard, guardAll: take the errors of a function, and of all functions in options. Returns {comments, remove()}. */
  function add({name,guard,guardAll},{open,knows} = {}) {
    if (!kept.has(name)) kept.set(name,[]);
    const tabs = kept.get(name);
    const holder = mark => tabs.find(({root,notes}) => root.isConnected && notes.has(mark));
    const isKnown = mark => tabs.some(({notes}) => notes.has(mark));

    const review = {
      has:guard(mark => isKnown(mark) || !!knows?.(mark)),
      reveal:guard(mark => (holder(mark) || open(mark.artifact)).notes.reveal(mark)),
      sync:guard(() => {for (const {notes} of tabs) notes.sync()}),
      picture() {}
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
         * `into` to addContent() or addFiles(). Without it the comments go into the message. close(): the place is gone, and
         * its comments with it.
         */
        createTarget(options) {
          const target = createTarget({...guardAll(options),format:contents.format}),stop = contents.collect(target);
          forget.push(stop);
          return {...target,close:stop};
        },
        /**
         * The list of the comments of a target, as over the message field. jump(mark): goes to a comment.
         * Returns {element, update()}.
         */
        createShelf:(target, {jump}) => contents.createShelf({marks:target.marks,remove:target.remove,jump:guard(jump)}),
        /**
         * Shows files with comments in the box: {box, into, bring()}. bring() makes the box visible. The box has to be in
         * the page. place: of describe() in the window half, for the files of another chat. texts: [{name, text}] in
         * Markdown, which are in no file. head: an element in place of the name of the file. shown(name) runs when another
         * file or text shows. Returns {open(name, {line}), reveal(mark), isBusy(), ready(), close()}. isBusy(): a comment is open.
         * ready() resolves when text() of the target can have the pictures of all its comments.
         */
        addFiles({box,into,bring,place,texts = [],head,shown}) {
          const root = document.createElement('section'),{markup,create} = viewers();
          root.className = 'review-frame file-view';
          root.innerHTML = markup('<b class="review-file"></b>');
          box.append(root);
          const title = root.querySelector('.review-file');
          if (head) title.replaceWith(head);
          const viewer = create({root,into,place,changed(file) {
            if (file) shown?.(file.name);
            Object.assign(title,{textContent:file?.name.split('/').at(-1) ?? '',title:file?.name ?? ''});
          },bring:bring && guard(bring),restore,isShown:() => root.getClientRects().length > 0});
          files.push(viewer);
          for (const {name,text} of texts) viewer.addText(name,text);
          function restore() {
            if (viewer.notes.isOn()) for (const mark of into?.documents.entries() ?? []) viewer.keep(mark);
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
            reveal:viewer.reveal,isBusy:viewer.isBusy,ready:() => viewer.loadPictures(into?.documents.entries() ?? []),close
          };
        },
        /** A tab with comments: {root, notes}. `notes` is from addContent(). */
        addTab:tab => tabs.push(tab),
        /**
         * Gives the notes of a tab the comments on this document from closed tabs and from the draft.
         * again(note) puts a note on the document, restore(mark) makes one from the draft.
         */
        adopt(document,own,{again,restore}) {
          for (const {root,notes:{annotations}} of tabs) if (!root.isConnected) {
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
        },
        /** Comments and drawings on a page of webPages, see live-page/marks.js. */
        createPageMarks:options => createPageMarks(guardAll(options)),
        /** The text of startInside() for the script in such a page, see live-page/inside.js. */
        insideSource
      }
    };
  }
  /**
   * The comments on a view or on one kind of tabs of an extension that does nothing for them itself, see plain-comments.js.
   * name: the first tab, as a comment knows it. open(): opens a tab that the user has not opened since the start.
   * isNeeded(): the extension has no comments of its own. Returns {coverTab(tab), coverView(view), remove()}.
   */
  function addPlain({name,open,isNeeded}) {
    const covered = [],holder = mark => covered.find(({notes}) => notes.has(mark));
    const review = {
      has:mark => !!holder(mark) || isNeeded() && mark.artifact === name,
      reveal(mark) {
        if (!holder(mark)) open();
        holder(mark)?.notes.reveal(mark);
      },
      sync() {for (const {notes} of covered) notes.sync()},
      picture() {}
    };
    reviews.push(review);
    // Returns whether the place got the comments.
    const add = cover => place => {
      if (!isNeeded()) return false;
      covered.push(cover(place,{viewers,contents,panels}));
      return true;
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
