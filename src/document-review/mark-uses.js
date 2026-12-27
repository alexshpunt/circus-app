// What keeps a mark in a document: its quotes in the message, its comment, its questions and its unsent text.
// `a.quoted` is the number of its quotes in the message now. A mark without uses goes away.
const uses=a=>(a.quoted||0)+(a.mark?1:0)+a.messages.length+(a.job?1:0)+(a.text||a.attachments?.length?1:0);
module.exports={
  uses,
  // Undo in the message returns such a mark, not Undo in the document.
  onlyQuoted:a=>a.quoted>0&&uses(a)===a.quoted,
  // What the agent has or what is only quoted does not move.
  fixed:a=>a.mark?!!a.mark.sent:a.quoted>0
};
