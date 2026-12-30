// Questions and answers as text: the blocks in the messages of an agent, and the message with the answers of the user.
const LANGUAGE = 'question';
// Code in a line can start with ``` too, but then more of them follow.
const FENCE = /^(?<indent>\s*)(?<fence>`{3,}|~{3,})\s*(?<info>[^`]*)$/;
const OPTION = /^\s*[-*] (?<box>\[[ x]\] )?(?<rest>.+)$/;
const RECOMMENDED = /\s*\(recommended\)\s*$/i;
const FACT = /^\s*(?<name>For now|Urgent|Context): (?<value>.+)$/;

/**
 * Returns the question blocks of a message: [{source, info, number, before}]. A block without its end is not a question
 * yet. number: how many equal blocks stand above. before: the text above the block, without other questions.
 */
function findBlocks(text) {
  const blocks = [],above = [];
  let open;
  for (const line of text.split('\n')) {
    const {indent,fence,info} = line.match(FENCE)?.groups ?? {};
    if (!open) {
      if (fence) open = {indent,fence,info:info.trim(),lines:[]};
      // Only the start of a block of another kind matters for the text above.
      if (fence && isQuestion(open)) continue;
    } else if (fence?.startsWith(open.fence) && !info) {
      if (isQuestion(open)) {
        const source = open.lines.join('\n').trimEnd();
        blocks.push({source,info:open.info.split(/\s+/).slice(1).join(' '),number:blocks.filter(block => block.source === source).length,before:above.join('\n').trim()});
        open = undefined;
        continue;
      }
      open = undefined;
    } else if (isQuestion(open)) {
      open.lines.push(line.startsWith(open.indent) ? line.slice(open.indent.length) : line.trimStart());
      continue;
    }
    above.push(line);
  }
  return blocks;
}
const isQuestion = ({info}) => info.split(/\s+/)[0] === LANGUAGE;

/** Finds a question again in the same chat. */
const keyOf = (chat, {source,number}) => JSON.stringify([chat,number,source]);

/**
 * Reads a block. The lines above the options are the question. An option is "- Label | description (recommended)". With
 * "- [ ] Label" the user can choose several. Returns {prompt, options, multi, now, urgent, files}.
 */
function parseQuestion(source) {
  const prompt = [],options = [],files = [];
  let multi = false,now,urgent;
  for (const line of source.split('\n')) {
    const fact = line.match(FACT)?.groups,option = line.match(OPTION)?.groups;
    if (fact) {
      const value = fact.value.trim();
      if (fact.name === 'Context') files.push(value);
      else if (fact.name === 'Urgent') urgent = value;
      else now = value;
    } else if (option) {
      multi ||= option.box !== undefined;
      const [label,...about] = option.rest.replace(RECOMMENDED,'').split(' | ');
      options.push({label:label.trim(),about:about.join(' | ').trim(),recommended:RECOMMENDED.test(option.rest)});
    } else if (line.trim()) prompt.push(line.trim());
  }
  return {prompt:prompt.join('\n'),options,multi,now,urgent,files:[...new Set(files)]};
}

const nameOf = path => decodeURIComponent(path.replace(/%(?![\da-f]{2})/gi,'%25')).split('/').pop();
/** The words of a text with pictures. A picture gives its description, or else the name of its file. */
const plain = text => text.replace(/!\[([^\]]*)\]\(<?([^)>]*)>?\)/g,(_,words,path) => words || nameOf(path))
  .replace(/<img\b[^>]*>/gi,tag => /\balt="([^"]+)"/i.exec(tag)?.[1] ?? nameOf(/\bsrc="([^"]+)"/i.exec(tag)?.[1] ?? '')).trim();

/** A path as the project has it: without the folder of the chat. */
function ownPath(path, folder = '') {
  const own = path.replace(/^\.\//,''),start = folder.replace(/^[a-z]:.*/is,disk => disk.replaceAll('\\','/')) + '/';
  return own.startsWith(start) ? own.slice(start.length) : own;
}

const isAnswered = ({picked,text,files,comments,skip}) => skip || picked.length > 0 || text.trim() !== '' || files.length > 0 || comments.length > 0;

/** The words of an answer, without its files and comments. */
function answerWords({picked,text,skip}) {
  const note = text.trim();
  if (skip) return note ? `Not needed: ${note}` : 'Not needed';
  return [picked.map(plain).join(', '),note].filter(Boolean).join(' — ');
}

const lead = ({prompt}) => `**${plain(prompt).replaceAll('\n',' ')}**`;
/** The message with the answers. answers: [{…, words}] in the order of the questions. words: the comments as Markdown. */
function buildMessage(questions, answers) {
  return questions.map((question,index) => [question,answers[index]]).filter(([,answer]) => isAnswered(answer))
    .map(([question,answer]) => [`${lead(question)} ${answerWords(answer)}`,...answer.files.map(file => `![Attachment](${file})`),answer.words].filter(Boolean).join('\n\n').trim())
    .join('\n\n');
}
/**
 * Where the answer to a question starts, or -1. The stored message has no pictures, and the texts around a picture have
 * nothing between them. A quote of the same words has a space in front.
 */
function placeOf(question, message) {
  const words = lead(question);
  let at = message.indexOf(words);
  while (at >= 0 && !/(^|\n\n|\S)$/.test(message.slice(0,at))) at = message.indexOf(words,at + 1);
  return at;
}
/**
 * Returns the answer in a message of the user, or undefined. It is empty when it had only pictures. questions: all that
 * the same message can answer.
 */
function findAnswer(question, message, questions = []) {
  const start = placeOf(question,message);
  if (start < 0) return;
  const answer = message.slice(start + lead(question).length);
  const ends = questions.map(other => placeOf(other,answer)).filter(end => end >= 0);
  return answer.slice(0,Math.min(answer.length,...ends)).trim();
}
/** An answer in one line: its words, and how many comments came with it. */
function shorten(answer) {
  const parts = answer.split('\n\n'),comments = parts.filter(part => part.startsWith('>')).length;
  if (!comments) return answer || 'A picture';
  return [/^(>|!\[)/.test(parts[0]) ? '' : parts[0],comments === 1 ? '1 comment' : comments + ' comments'].filter(Boolean).join(' · ');
}
/** The same for a row, which shows no pictures. */
const toRow = answer => shorten(answer.replace(/!\[[^\]]*\]\([^)]*\)/g,'').trim());

module.exports = {LANGUAGE,findBlocks,keyOf,parseQuestion,plain,ownPath,isAnswered,answerWords,buildMessage,findAnswer,shorten,toRow};
