// The whole chat as Markdown: the messages, the answers and one line for each step.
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
function dayAndTime(at) {
  const two = number => String(number).padStart(2,'0'),day = new Date(at);
  return `${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())} ${two(day.getHours())}:${two(day.getMinutes())}`;
}

/**
 * turns: all turns of the chat. agent: its name. wordsOf(turn): the message of the user. describe(call): what a step did, see
 * steps/describe.js. timeOf(turn, item): the time that orders the parts of a turn.
 */
function markdownOf({title,turns,agent,wordsOf,describe,timeOf}) {
  const parts = ['# ' + title.replace(/\s+/g,' ').trim()];
  // The agent goes on under its heading, also when a part of the history begins in the middle of its answer.
  let speaker,isList = false;
  function add(name, text, isStep = false) {
    if (!text.trim()) return;
    if (speaker !== name) parts.push('## ' + name);
    speaker = name;
    if (isStep && isList) parts[parts.length - 1] += '\n' + text;
    else parts.push(text.trim());
    isList = isStep;
  }
  function lineOf(call) {
    const {verb,target,scope,failed,error} = describe(call);
    const end = call.cancelled ? 'stopped' : error || failed ? 'failed' : '';
    return '- ' + [[verb,code(target ?? '')].filter(Boolean).join(' '),scope?.replace(/\s+/g,' ').trim(),end].filter(Boolean).join(' · ');
  }
  function noticeLine(notice) {
    const {name,lead,reason,fact} = noticeWords(notice);
    return '- ' + [name + (notice.count > 1 ? ' ×' + notice.count : ''),code([lead,reason].filter(Boolean).join(' · ')),fact].filter(Boolean).join(' · ');
  }
  for (const turn of turns) {
    // Only some agents tell the times of an old conversation.
    const words = wordsOf(turn).replace(/!\[([^\]]*)\]\(attachment:[^)]*\)/g,'*$1*');
    if (words.trim()) {
      speaker = undefined;
      add('You' + (turn.t && turn.at ? ' · ' + dayAndTime(turn.at) : ''),words);
    }
    const rows = [
      ...(turn.messages ?? []).map(item => ({item,name:'Message from ' + [item.name,item.address && `(${item.address})`].filter(Boolean).join(' '),text:[item.word,item.text].filter(Boolean).join('\n\n')})),
      ...(turn.tools ?? []).map(item => ({item,name:agent,text:lineOf(item),isStep:true})),
      ...(turn.notices ?? []).map(item => ({item,name:agent,text:noticeLine(item),isStep:true})),
      ...(turn.responses ?? []).map(item => ({item,name:agent,text:withoutGiven(item.text)}))
    ].map(row => ({...row,time:timeOf(turn,row.item)})).sort((a,b) => a.time - b.time);
    for (const {name,text,isStep} of rows) add(name,text,isStep);
    if (turn.reply !== undefined) add(agent,turn.reply);
    const end = turn.notice || turn.fault && faultOf(turn);
    if (end) add(agent,`*${end}*`);
  }
  return parts.join('\n\n') + '\n';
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

/** A name that Windows takes too. */
const fileNameOf = title => (title.replace(/[\\/:*?"<>|\x00-\x1f]+/g,' ').replace(/\s+/g,' ').trim().slice(0,100).replace(/[. ]+$/,'') || 'Chat') + '.md';

module.exports = {markdownOf,readAll,fileNameOf};
