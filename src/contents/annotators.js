// Connects the annotator to the chat, the message and the contents. It is an extension, so it gets everything from here.
const {markOf,quoteOf} = require('contents/places');
const {offsetOf,rangeIn,selectedIn,isAt,isSelecting} = require('contents/text');
const {contentOf,sameContent,hasFrame,visibleBox,overlap} = require('snapshots/content');

/**
 * chat: what the annotator needs of the chat, see prototype.js.
 * Returns add(create). create(core) starts the annotator and returns what contents.provide() takes, and also
 * {part, stop()}: the comments as a part of the message, see message-parts.js, and the end. stop() takes the comments that the
 * user did not send yet out of `marks` and returns their text. add() returns such a stop() for all places with comments.
 */
module.exports = ({contents,messageParts,...chat}) => function add(create) {
  // Before the second one starts: it would put the comments into the message once more.
  contents.checkFree();
  const ending = new AbortController();
  const {ownerOf,chatMarks,inFields,chosen} = contents;
  const made = create({...chat,signal:ending.signal,
    // The places of the comments outside the message, and the one that gets a new comment.
    ownerOf,chatMarks,inFields,chosen,
    // How the contents tell about their places.
    markOf,quoteOf,uses:require('document-review/mark-uses').uses,
    // What other extensions do with the selected words.
    selectionActions:require('selection-actions').list,
    phone:{isPhone:require('phone/index').isPhone,sheet:require('phone/sheet'),selection:require('phone/selection')},
    offsetOf,rangeIn,selectedIn,isAt,isSelecting,
    // The picture of what a view shows.
    contentOf,sameContent,hasFrame,visibleBox,overlap,still:require('snapshots/still')});
  // It failed at the start, and can listen to the page already.
  if (!made) {
    ending.abort();
    return () => '';
  }
  const part = messageParts.add(made.part),takeBack = contents.provide(made);
  return () => {
    const texts = [];
    // After an error in the annotator the rest of Circus must still get rid of it.
    for (const take of [contents.takeUnsent,made.stop,takeBack]) {
      try { texts.push(...[take()].flat().filter(Boolean)); } catch (error) { console.error(error); }
    }
    part.remove();
    ending.abort();
    return texts.join('\n\n');
  };
};
