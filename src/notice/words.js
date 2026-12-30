// What a notice of an agent says in its row. See the notices in docs/design.md, and real/notices for the form of a notice.
const {readable,brief} = require('agents/failure-words');

const NAMES = {error:'Error',warning:'Warning',info:'Note'};
const TONES = {error:'failed',warning:'warned',info:'note'};
// The agent host tells a new try, its pause and its number only in these words.
const RETRY = /^Trying again\b(?: in (\d+) s)?(?:, (?:attempt )?(\d+)(?: of (\d+))?)?/;
const EXTENSION = /^Extension failed: (.+)$/s;

const firstLine = text => text.trim().split('\n')[0];
const counted = (count, word) => `${count} ${count === 1 ? word : /y$/.test(word) ? word.slice(0,-1) + 'ies' : word + 's'}`;

/** pause: in seconds. Nothing for a notice that is not about a new try. */
function readRetry(title = '') {
  const found = RETRY.exec(title);
  if (!found) return;
  const [pause,attempt,limit] = found.slice(1).map(text => text && Number(text));
  return {pause:pause ?? 0,attempt,limit};
}
/** The name of the extension that stands in the path of its file. */
function extensionOf(path) {
  const parts = path.split(/[\\/]/).filter(Boolean);
  if (/^index\.\w+$/.test(parts.at(-1))) parts.pop();
  while (parts.length > 1 && ['src','dist','lib'].includes(parts.at(-1))) parts.pop();
  return (parts.at(-1) ?? path).replace(/\.[cm]?[jt]s$/,'');
}

const isWaiting = notice => notice.retry?.state === 'waits';
/** How long until the next try, as text. now: on the clock of the chat. */
function countdown({retry}, now) {
  // The clock of the chat stands some milliseconds back while it draws, so rounding up could give more than the pause.
  const seconds = Math.min(retry.pause,Math.ceil((retry.until - now) / 1000));
  return seconds > 0 ? `in ${seconds} s` : 'now';
}
/** What the agent does while it waits for the next try. Nothing when it does not wait. */
function retryStep(notices = [], now) {
  const notice = notices.findLast(isWaiting);
  if (!notice) return;
  const time = countdown(notice,now);
  return time === 'now' ? 'Trying again' : 'Waits for the model · tries again ' + time;
}

function retryWords({text,retry}) {
  const {attempt,limit,state} = retry,number = attempt + (limit ? ' of ' + limit : ''),reason = brief(text);
  if (state === 'waits') return {name:'Trying again',tone:'warned',reason,fact:'try ' + number};
  if (state === 'answered') return {name:'Tried again',tone:'note',lead:reason,fact:'answered on try ' + number};
  return {name:'Stopped trying',tone:state === 'failed' ? 'failed' : 'warned',reason,fact:counted(attempt,'try')};
}
/**
 * {name, tone, lead, reason, fact, body}. tone: failed, warned or note. The reason has the color of the tone, and lead and
 * fact stand before and after it. body: the paragraphs with all that the notice says.
 */
function wordsOf(notice) {
  const {severity,title,text,retry} = notice;
  if (retry) return {...retryWords(notice),body:[readable(text)]};
  const tone = TONES[severity] ?? 'note',path = EXTENSION.exec(title)?.[1];
  if (path) return {name:'Extension failed',tone,lead:extensionOf(path),reason:firstLine(text),body:[text,path]};
  return {name:NAMES[severity] ?? NAMES.info,tone,lead:firstLine(title),reason:firstLine(readable(text)),body:[title,readable(text)]};
}

module.exports = {readRetry,wordsOf,isWaiting,countdown,retryStep,counted};
