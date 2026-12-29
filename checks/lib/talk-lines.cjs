const {RULES,ENDED} = require('../../src/speech/talk-rules.js');

const LINES = [['rules',`<voice-conversation-rules>\n${RULES}\n</voice-conversation-rules>`],['ended',`<voice-conversation-ended>${ENDED}</voice-conversation-ended>`]];

/** Parts a prompt into {prompt, lines}: what the user sent, and which texts about the conversation came at its end: "rules" or "ended". */
module.exports = function readTalk(prompt) {
  const lines = [],left = [];
  for (const part of prompt) {
    let {text} = part;
    if (part.type !== 'text') {
      left.push(part);
      continue;
    }
    for (const [name,words] of LINES) if (text.endsWith(words)) {
      lines.push(name);
      text = text.slice(0,-words.length).trimEnd();
    }
    if (text) left.push({...part,text});
  }
  return {prompt:left,lines};
};
