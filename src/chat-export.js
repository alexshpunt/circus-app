// A chat or a part of it as Markdown and as JSON: the messages, the answers and one line for each step.
// The same as a page is in export/page.js.
const {faultOf} = require('agents/state');
const {wordsOf:noticeWords} = require('notice/words');
const {withoutGiven} = require('embeds/given');
const MOST_LETTERS = 200;

/** The text in one line of code, also with backticks in it. */
function code(text) {
  const line = text.replace(/\s+/g,' ').trim(),short = line.length > MOST_LETTERS ? line.slice(0,MOST_LETTERS) + '…' : line;
  const fence = '`'.repeat(1 + Math.max(0,...[...short.matchAll(/`+/g)].map(([run]) => run.length)));
  const space = /^`|`$/.test(short) ? ' ' : '';
  return short && fence + space + short + space + fence;
}
/** The headings of a message stand below the one with the name of its writer. */
function withLowerHeadings(text) {
  const HEADING = /^ {0,3}(#{1,6})(?=\s|$)/,lines = text.split('\n');
  let fence;
  // A line with # in a block of code is no heading.
  const headings = lines.flatMap((line,at) => {
    const sign = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
    if (sign && !fence) fence = sign[1];
    else if (sign && sign[1].startsWith(fence) && !sign[2].trim()) fence = undefined;
    else if (!fence && HEADING.test(line)) return [{at,level:HEADING.exec(line)[1].length}];
    return [];
  });
  const lower = Math.max(0,3 - Math.min(...headings.map(({level}) => level)));
  for (const {at,level} of headings) lines[at] = lines[at].replace(HEADING,'#'.repeat(Math.min(6,level + lower)));
  return lines.join('\n');
}
function dayAndTime(at) {
  const two = number => String(number).padStart(2,'0'),day = new Date(at);
  return `${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())} ${two(day.getHours())}:${two(day.getMinutes())}`;
}

/**
 * What a conversation has, in its order: [{type, at, …}]. type: 'message' {from, address, text, turn}, 'step' {action, target,
 * details, state}, 'notice' {name, words, fact, count}, 'answer' {text} or 'end' {text}. at: the time, or undefined if the agent did not tell it.
 * turns: the turns of the chat. wordsOf(turn): the message of the user. describe(call): what a step did, see steps/describe.js.
 * timeOf(turn, item): the time that orders the parts of a turn. senderOf(message): the name of the agent that sent it.
 */
function partsOf({turns,wordsOf,describe,timeOf,senderOf}) {
  const line = text => text?.replace(/\s+/g,' ').trim() || undefined;
  function stepOf(call) {
    const {verb,target,scope,failed,error} = describe(call);
    return {type:'step',action:verb,target:target?.trim() || undefined,details:line(scope),state:call.cancelled ? 'stopped' : error || failed ? 'failed' : undefined};
  }
  function noticeOf(notice) {
    const {name,lead,reason,fact} = noticeWords(notice);
    return {type:'notice',name,words:line([lead,reason].filter(Boolean).join(' · ')),fact:fact || undefined,count:notice.count > 1 ? notice.count : undefined};
  }
  function messageOf(message) {
    const from = senderOf(message),{address} = message;
    return {type:'message',from,address:address && address !== from ? address : undefined,text:[message.word,message.text].filter(Boolean).join('\n\n')};
  }
  return turns.flatMap(turn => {
    const text = wordsOf(turn);
    const rows = [
      ...(turn.messages ?? []).map(item => ({item,part:messageOf(item)})),
      ...(turn.tools ?? []).map(item => ({item,part:stepOf(item)})),
      ...(turn.notices ?? []).map(item => ({item,part:noticeOf(item)})),
      ...(turn.responses ?? []).map(item => ({item,part:{type:'answer',text:item.text}}))
    ].map(row => ({...row,time:timeOf(turn,row.item)})).sort((a,b) => a.time - b.time);
    const end = turn.notice || turn.fault && faultOf(turn);
    return [
      // Only some agents tell the times of an old conversation.
      ...text.trim() ? [{type:'message',from:'user',at:turn.t && turn.at || undefined,text,turn}] : [],
      ...rows.map(({item,part}) => ({...part,at:item.at})),
      ...turn.reply === undefined ? [] : [{type:'answer',text:turn.reply}],
      ...end ? [{type:'end',text:end}] : []
    ];
  });
}

/** The text for a place where nobody has the files that are only in the chat. */
const withoutFiles = ({type,from,text}) => type === 'answer' ? withoutGiven(text) : from === 'user' ? text.replace(/!\[([^\]]*)\]\(attachment:[^)]*\)/g,'*$1*') : text;
const senderName = ({from,address}) => 'Message from ' + (address ? `${from} (${address})` : from);

/** agent: its name. isOne: the parts are one message or answer, which stands without the title and the names. */
function markdownOf({title,parts,agent,isOne}) {
  if (isOne) return parts.map(part => withoutFiles(part).trim()).join('\n\n') + '\n';
  const blocks = ['# ' + title.replace(/\s+/g,' ').trim()];
  // The agent goes on under its heading, also when a part of the history begins in the middle of its answer.
  let speaker,isList = false;
  function add(name, text, isStep = false) {
    if (!text.trim()) return;
    if (speaker !== name) blocks.push('## ' + name);
    speaker = name;
    if (isStep && isList) blocks[blocks.length - 1] += '\n' + text;
    else blocks.push(isStep ? text : withLowerHeadings(text.trim()));
    isList = isStep;
  }
  const listed = words => '- ' + words.filter(Boolean).join(' · ');
  for (const part of parts) {
    const {type,at} = part;
    if (type === 'step') add(agent,listed([[part.action,code(part.target ?? '')].filter(Boolean).join(' '),part.details,part.state]),true);
    else if (type === 'notice') add(agent,listed([part.name + (part.count ? ' ×' + part.count : ''),code(part.words ?? ''),part.fact]),true);
    else if (type === 'end') add(agent,`*${part.text}*`);
    else if (type === 'answer') add(agent,withoutFiles(part));
    else if (part.from === 'user') {
      speaker = undefined;
      add('You' + (at ? ' · ' + dayAndTime(at) : ''),withoutFiles(part));
    } else add(senderName(part),part.text);
  }
  return blocks.join('\n\n') + '\n';
}

/** The same for a script. The times are in ISO 8601, and a step has its whole target. */
function jsonOf({title,parts,agent}) {
  return JSON.stringify({title,agent,parts:parts.map(({turn,at,...part}) => ({...part,...part.text === undefined ? {} : {text:withoutFiles(part)},
    at:Number.isFinite(at) ? new Date(at).toISOString() : undefined}))},null,2) + '\n';
}

/** All turns of a chat. shown: those that it has loaded. before: the place where they begin. readOlder(before): {turns, before}, the part in front of it. */
async function readAll({shown,before,readOlder}) {
  let turns = [...shown];
  while (before) {
    const part = await readOlder(before);
    turns = [...part.turns,...turns];
    before = part.before;
  }
  return turns;
}

/** A name that Windows takes too, without its ending. */
const fileNameOf = title => title.replace(/[\\/:*?"<>|\x00-\x1f]+/g,' ').replace(/\s+/g,' ').trim().slice(0,100).replace(/[. ]+$/,'') || 'Chat';

module.exports = {partsOf,markdownOf,jsonOf,senderName,dayAndTime,readAll,fileNameOf};
