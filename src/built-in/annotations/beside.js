// The comments of a view that go with the message, or into another place next to it, such as the answer to a question.
// The user chooses the other place in the window of a comment. Without this choice a comment goes with the message.

/**
 * message: the documents of the message, see collection.js. other: those of the other place, see contents/target.js.
 * Returns the documents for a view, with both. A comment stays in its place until move(mark). A sent one always goes as a message.
 */
module.exports=function placeBeside(message,other){
  const isBeside=mark=>other.entries().includes(mark);
  // A comment is in both places for a moment. A view would drop one that is in none.
  function toMessage(mark){
    message.commit(mark);
    if(isBeside(mark))other.remove(mark);
  }
  return {
    ...message,beside:other,isBeside,
    homeOf:mark=>isBeside(mark)?other:message,
    entries:()=>[...message.entries(),...other.entries()],
    commit(mark){
      if(!mark.sent&&isBeside(mark))other.commit(mark);
      else toMessage(mark);
    },
    move(mark){
      if(isBeside(mark))return toMessage(mark);
      other.commit(mark);
      if(message.entries().includes(mark))message.remove(mark);
    },
    remove(mark){(isBeside(mark)?other:message).remove(mark)},
    // The message tells its views itself.
    follow:other.follow,unfollow:other.unfollow
  };
};
/** The button that moves a comment. place: the documents of the other place, if there is one. isThere: the comment is in it. */
module.exports.paintMove=function paintMove(button,place,isThere){
  button.hidden=!place;
  if(!place)return;
  button.textContent=isThere?'With next message':'Add to '+place.name;
  button.title=isThere?`Take it out of your ${place.name}`:`Send it with your ${place.name}, not with the next message`;
};
