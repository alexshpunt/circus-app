// Circus Core types the messages of other agents into the agent, so they come as messages of the user. A tag marks
// them: `<circus from="t7 reviewer">text</circus>` is from an agent or a script, and `<circus>t7 is done. …</circus>`
// is a note of the core about a helper.

/** The address of a terminal: t7, or vps/t7 on another machine. */
const ADDRESS = /^(?:[^\s/"<>]+\/)?t[0-9a-z]+$/;
// An extension of the agent can put the time before the message.
const STAMP = /^\[\d{4}-\d\d-\d\d[^\]\n]*\]\s*/;
const TAG = /^<circus(?: from="([^"]*)")?[^>]*>([^]*)<\/circus>$/;
// The command that the core offers the agent. The user has the button for it.
const COMMAND = /\s*(?:See|Read): circus read \S+$/;
// After a compaction the core gives the agent its task again. The first line of that message is only for the agent.
const TASK_AGAIN = /^Your context was compacted, so Circus gives you your task again\.[^\n]*\n+/;
// What the core says about a helper, and the word for it in the chat.
const NOTES = [
  [/^(?:finished its turn|is done)$/,{word:'finished'}],
  [/^asks you$/,{word:'asks'}],
  [/^exited \(exit 0\)$/,{word:'exited'}],
  [/^hit an error/,{word:'failed',bad:true}],
  [/^(?:failed|did not wake up|exited)/,{bad:true}],
];

function readSender(from) {
  const [first,...rest] = from.trim().split(/\s+/);
  return ADDRESS.test(first) ? {address:first,name:rest.join(' ')} : {name:from.trim()};
}
function readNote(text) {
  const [head,...lines] = text.replace(COMMAND,'').split('\n'),place = /^(\S+)\s*/.exec(head);
  if (!ADDRESS.test(place?.[1])) return {name:'Circus Core',text};
  const news = head.slice(place[0].length).replace(/\. (?:Its answer|Last lines):$|\.$/,'');
  const verb = /(?:^| )((?:still waits for you: it )?(?:finished its turn|is done|asks you|failed|waits for|stopped, a person|did not wake up|exited|is blocked|hit an error).*)$/.exec(news);
  if (!verb) return {address:place[1],name:'',text:[news,...lines].join('\n').trim()};
  const said = verb[1].replace(/^still waits for you: it /,''),known = NOTES.find(([pattern]) => pattern.test(said))?.[1];
  const error = /^hit an error: (.*)$/.exec(said)?.[1];
  if (error) lines.unshift(error);
  return {address:place[1],name:news.slice(0,verb.index).trim(),word:said,...known,text:lines.join('\n').trim()};
}

/** The row for the task that the agent got again. */
const taskAgain = text => ({name:'Got its task again',isTaskAgain:true,text:text.trim()});
function readMarked(from, text) {
  if (from === 'Task' && TASK_AGAIN.test(text)) return taskAgain(text.replace(TASK_AGAIN,''));
  return {...readSender(from),text};
}

/**
 * Reads the messages of other agents: `[{address, name, word, bad, text}]`. `address` is the terminal of the agent, and
 * a script has none. `word` is what happened to a helper, `bad` marks a failure. `isTaskAgain`: see taskAgain().
 * Nothing for a message of the user.
 */
function readAgentMessages(message) {
  const text = message.trim().replace(STAMP,'');
  // The core sends the notes that wait for the agent together.
  const tags = text.split(/(?<=<\/circus>)\n(?=<circus[ >])/).map(part => TAG.exec(part));
  if (!tags.every(Boolean)) return undefined;
  return tags.map(([,from,body]) => from === undefined ? readNote(body.trim()) : readMarked(from,body.trim()));
}

/** A quote can end inside the closing tag. */
function withoutEnd(text) {
  const at = text.lastIndexOf('</');
  return at >= 0 && '</circus>'.startsWith(text.slice(at)) ? text.slice(0,at) : text;
}

/** The start of such a message in a quote, which can end before the message does: {name, text}. Nothing for other text. */
function readQuote(quote) {
  const text = quote.replace(STAMP,''),tag = /^<circus(?: from="([^"]*)")?[^>]*>/.exec(text);
  if (!tag) return undefined;
  const name = tag[1] === undefined ? 'Circus Core' : readSender(tag[1]).name || 'Another agent';
  return {name,text:withoutEnd(text.slice(tag[0].length)).trim()};
}

/**
 * The title of a chat without the tag. The host names a chat after its first message until the agent gives it a title,
 * and cuts the name. Nothing if only the tag is left.
 */
function readTitle(title) {
  return /^<circus[ >]/.test(title?.replace(STAMP,'')) ? readQuote(title)?.text || undefined : title;
}

module.exports = Object.assign(readAgentMessages,{readQuote,readTitle,taskAgain,ADDRESS});
