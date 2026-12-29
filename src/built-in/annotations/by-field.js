// Where the comments of a view go: into the field with the cursor, or the last one that had it. This is the message field or
// the field of an answer, see choose() in contents/index.js.

/**
 * message: the documents of the message, see collection.js. inFields(): the targets with a field of their own, see
 * contents/target.js. chosen(): the one of the chosen field, or nothing for the message.
 * Returns the documents for a view, with the comments of all fields. A comment stays in its place. A sent one always goes as a
 * message.
 */
module.exports=function placeByField(message,{inFields,chosen}){
  const places=()=>inFields().map(({documents})=>documents);
  /** The place of a comment, also of one that is in none yet. */
  function homeOf(mark){
    const own=places().find(place=>place.entries().includes(mark));
    return own??(mark&&message.entries().includes(mark)?message:chosen()?.documents??message);
  }
  return {
    ...message,homeOf,
    entries:()=>[...message.entries(),...places().flatMap(place=>place.entries())],
    commit(mark){
      const home=homeOf(mark);
      if(!mark.sent||home===message)return home.commit(mark);
      message.commit(mark);
      home.remove(mark);
    },
    remove(mark){homeOf(mark).remove(mark)}
  };
};
