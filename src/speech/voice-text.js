// A recording in the text of a message. Its address is an attachment of this window, or the file that the agent host kept.
const NAME = 'Voice message';
const WRITTEN = /!\[Voice message\]\((?:<[^>]*>|[^)]*)\)/g;

// Tells the agent that the user listens and talks. The user does not see it. A piece can end in the middle of a thought.
const IN_CONVERSATION = '<voice-conversation answer-with="hc voice say"/>';
const PIECE_OF_CONVERSATION = '<voice-conversation answer-with="hc voice say" piece="the user may still speak"/>';
const MARKS = /<voice-conversation answer-with="hc voice say"[^<>]*\/>/g;

const withoutAddress = text => text.replace(WRITTEN,`![${NAME}]()`);

module.exports = {
  NAME,
  IN_CONVERSATION,
  PIECE_OF_CONVERSATION,
  /** The words of the user can go on after this message. */
  isPiece:text => text.includes(PIECE_OF_CONVERSATION),
  withoutConversation:text => text.replace(MARKS,'').trimStart(),
  write:address => `![${NAME}](${address.startsWith('attachment:') ? address : `<${address}>`})`,
  /** Where the recordings of a text are. */
  addresses:text => [...text.matchAll(WRITTEN)].map(([written]) => written.slice(written.indexOf('](') + 2,-1).replace(/^<|>$/g,'')),
  isIn:text => text.search(WRITTEN) >= 0,
  /** The window and the agent host have different addresses for one recording. */
  withoutAddress,
  /** A message comes back from the agent with other breaks around its attachments. */
  comparable:text => withoutAddress(text).replace(/\s+/g,''),
  withName:text => text.replace(WRITTEN,NAME)
};
