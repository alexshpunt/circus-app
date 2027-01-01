// A recording in the text of a message. Its address is an attachment of this window, or the file that the agent host kept.
const NAME = 'Voice message';
const WRITTEN = /!\[Voice message\]\((?:<[^>]*>|[^)]*)\)/g;

// Tells the agent that the user listens and talks. The user does not see it. A piece can end in the middle of a thought.
const IN_CONVERSATION = '<voice-conversation answer-with="circus voice say"/>';
const PIECE_OF_CONVERSATION = '<voice-conversation answer-with="circus voice say" piece="the user may still speak"/>';
// How to talk, and the end of the talk. They stand after the words, because the first words of a chat can become its name.
const rules = require('speech/talk-rules');
/** Older messages have the former name of the command, `hc`. */
const MARKS = /<voice-conversation answer-with="(?:circus|hc) voice say"[^<>]*\/>|<voice-conversation-(rules|ended)>[^]*?<\/voice-conversation-\1>/g;

const withoutAddress = text => text.replace(WRITTEN,`![${NAME}]()`);

module.exports = {
  NAME,
  IN_CONVERSATION,
  PIECE_OF_CONVERSATION,
  RULES:`<voice-conversation-rules>\n${rules.RULES}\n</voice-conversation-rules>`,
  ENDED:`<voice-conversation-ended>${rules.ENDED}</voice-conversation-ended>`,
  /** The content of a prompt with lines for the agent around it, see linesOfTalk() in talk.js. */
  wrap(content,{before,after}) {
    const [first] = content,last = content.at(-1);
    if (before && first?.type === 'text') first.text = before + '\n\n' + first.text;
    else if (before) content.unshift({type:'text',text:before});
    if (after && last?.type === 'text') last.text += '\n\n' + after;
    else if (after) content.push({type:'text',text:after});
    return content;
  },
  /** What a message is in a conversation: a "piece", after which the user can go on, or a "whole" thought. */
  talkOf:text => text.includes(PIECE_OF_CONVERSATION) ? 'piece' : text.includes(IN_CONVERSATION) ? 'whole' : undefined,
  withoutConversation:text => text.replace(MARKS,'').trim(),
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
