// A place for comments outside the message, such as the answer to a question. A view of documents takes it instead of
// the message (collection.js), or the user chooses it with its field. The comments look and work the same.

const upgrade = require('contents/old-marks');

/**
 * name: how the buttons call the place, such as "answer". marks: the comments from an earlier start.
 * changed(): runs after each change. send(mark): sends one comment at once. Without it the view has no "Send now".
 * format(marks): the text of comments for the agent. choice(isChosen): runs when the user chose or left the field with the list
 * of the place, see choose() in index.js.
 */
module.exports = function createTarget({name,marks = [],changed = () => {},choice = () => {},send,format}) {
  const list = marks.map(upgrade),views = new Set();
  function update() {
    for (const sync of views) sync();
    changed();
  }
  function add(mark) {
    if (!list.includes(mark)) list.push(mark);
    update();
  }
  function remove(mark) {
    if (!list.includes(mark)) return;
    list.splice(list.indexOf(mark),1);
    update();
  }
  const open = () => list.filter(mark => !mark.sent);

  return {
    choice,
    /** What a view of documents needs, as in collection.js. A quote belongs to the message, so there is none. */
    documents:{
      name,hint:`Add to ${name} (Enter)`,sends:!!send,
      entries:() => [...list],
      commit(mark) {
        add(mark);
        if (mark.sent) send(mark);
      },
      remove,
      unquote() {},
      follow:sync => {views.add(sync)},
      unfollow:sync => {views.delete(sync)}
    },
    /** The comments that the user did not send yet. They are plain data, so they can be stored. */
    marks:open,
    remove,
    /** Takes the comments that the place has now, for example after a change in another chat of the window. */
    set(marks) {
      if (marks.length === open().length && marks.every(mark => list.includes(mark))) return;
      list.splice(0,list.length,...marks.map(upgrade));
      for (const sync of views) sync();
    },
    /** These comments as Markdown for the agent, with their pictures. */
    text:(only = open()) => format(only),
    /** The comments are with the agent, all or only these. They stay in the view. A button can have this as its onclick. */
    sent(only) {
      for (const mark of Array.isArray(only) ? only : list) mark.sent = true;
      update();
    },
    /** The comments still wait, for example after send() until the user chose a chat. */
    wait(marks) {
      for (const mark of marks) mark.sent = false;
      update();
    }
  };
};
