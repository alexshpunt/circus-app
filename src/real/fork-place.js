// The places in a session where a new chat can go on, or where the chat can go back. The agent marks them, see
// real/cursors. The host keeps each mark in the history, so the part before it loads without the agent.

// The message that began this turn. Another agent can write it too, and then it stands in the work.
function firstMessage({messageId,user,messages,tools,thoughts,responses}) {
  if (messageId || user) return messageId;
  const [first] = messages;
  return first && [...tools,...thoughts,...responses].every(({at}) => at >= first.at) ? first.agentId : undefined;
}

/** The cursor before the message that began this turn, where the agent can take the session back. */
const findRewindPlace = ({cursors}, turn) => cursors.find('before '+firstMessage(turn),'rewind');

/**
 * answer: the ID of the last text. isEnd: the turn ends with it.
 * Returns {cursor, before}: the cursor for the agent, and the place in the history of the host. Nothing without a mark.
 */
function findForkPlace({turns,cursors}, turn, answer, isEnd) {
  const after = cursors.find('after '+answer,'fork');
  if (after) return {cursor:after,before:'cursorId/'+after};
  // An agent that tells an earlier session again can mark only the messages of the user.
  const next = isEnd && turns[turns.indexOf(turn) + 1],message = next && firstMessage(next);
  const cursor = message && cursors.find('before '+message,'fork');
  return cursor ? {cursor,before:'messageId/'+message} : undefined;
}

module.exports = {findForkPlace,findRewindPlace};
