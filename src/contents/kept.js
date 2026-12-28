// The comments that a chat keeps with its message. The annotator (contents/index.js) makes and changes them. They stay here
// while it is off, so the chat saves them, and each one keeps its turn when older turns come before it.
const upgrade = require('contents/old-marks');

/** entries: what the chat saved. turns: those of the chat. Returns {marks, part}. part is for message-parts.js. */
module.exports = function keepMarks(entries = [],turns) {
  const marks = entries.filter(mark => mark.artifact || turns[mark.turn])
    .map(mark => mark.artifact ? upgrade({...mark}) : {...mark,turn:turns[mark.turn]});
  return {marks,part:{
    has:() => false,
    take() {},
    returned(queue) {
      // Another part of the message can have marks too.
      for (const mark of queue.flatMap(({marks:own = []}) => own)) if (marks.includes(mark)) mark.sent = false;
    },
    snapshot(history,queue) {
      // Simulation queues do not survive a reload. Recover undelivered marks as drafts.
      const queued = new Set(queue.flatMap(item => item.marks || []));
      return marks.map(mark => {
        const entry = {...mark,sent:!!mark.sent && !queued.has(mark)};
        if (!mark.artifact) entry.turn = history.indexOf(mark.turn);
        return entry;
      });
    }
  }};
};
