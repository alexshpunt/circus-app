// Which question the Inbox shows. The window has one Inbox, and each question stands in its own chat, next to the files of
// that chat. So the place in the list cannot belong to one of the chats.

/** groups(): the open questions, see store.js. */
module.exports = function createShown(groups) {
  let key,id,order = [];
  const find = () => groups().flatMap(({questions}) => questions).find(question => question.key === key);
  return {
    /** The height of the question under its message, see split() of the kit. */
    size:{value:0},
    /** Without a key the Inbox opens where it was, or at the first question. */
    choose(next) {
      if (next || !find()) key = next ?? groups()[0]?.id;
    },
    /** The question, or nothing when all are over. The next one takes the place of one that is over. */
    get() {
      const ids = groups().map(({id}) => id);
      if (!find()) key = order.slice(order.indexOf(id) + 1).find(id => ids.includes(id)) ?? ids.at(-1);
      const question = find();
      id = question?.group.id;
      order = ids;
      return question;
    }
  };
};
