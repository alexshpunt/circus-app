// A recording in the text of a message. Its address is an attachment of this window, or the file that the agent host kept.
const NAME = 'Voice message';
const WRITTEN = /!\[Voice message\]\((?:<[^>]*>|[^)]*)\)/g;

const withoutAddress = text => text.replace(WRITTEN,`![${NAME}]()`);

module.exports = {
  NAME,
  write:address => `![${NAME}](${address.startsWith('attachment:') ? address : `<${address}>`})`,
  isIn:text => text.search(WRITTEN) >= 0,
  /** The window and the agent host have different addresses for one recording. */
  withoutAddress,
  /** A message comes back from the agent with other breaks around its attachments. */
  comparable:text => withoutAddress(text).replace(/\s+/g,''),
  withName:text => text.replace(WRITTEN,NAME)
};
