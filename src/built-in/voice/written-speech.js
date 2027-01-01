// Finds what an agent will say in a shell command that it still writes, so that the voice can begin before the end of it.
const SAY = ['circus','voice','say'],isSay = words => SAY.every((word,index) => words[index] === word);
// These take no time and prove nothing. After any other command the words can be wrong until it has ended.
const QUICK = new Set(['cd','export','true',':']);
const END_OF_COMMAND = /[;&|\n]/;
// What stands inside or after these is no plain list of commands.
const UNKNOWN = /^(?:[`(){}]|<<)/;
const FILLED = /^\$[\w{('"@*#?!$-]/,VARIABLE = /^\$(?:\w+|\{\w+\}|[@*#?!$-])/;
const ESCAPED = '"\\$`';
// A sentence has an end when the next one began. A single letter before the dot is a short form, such as "e. g.".
const SENTENCE_END = /(?<!(?:^|[^\p{L}])\p{L})[.!?…]+["'»”)]*\s+(?=[^\s\p{Ll}])|\n+(?=\S)/gu;
const LEAST = 10; // A voice sounds bad with fewer letters.

/**
 * command: what is there of it. isWhole: nothing more comes. Returns [{sentences, isWhole, isNext}], one for each
 * `circus voice say` with words. isNext: nothing before it takes time or can fail, so the words are true already.
 */
module.exports = function readWrittenSpeech(command, isWhole) {
  const found = [];
  let isNext = true;
  for (const {words,isOver,isKnown,isAfterBar} of commandsIn(command,isWhole)) {
    // What follows || runs only after a failure.
    isNext &&= !isAfterBar;
    const speaks = isSay(words);
    if (speaks) {
      const [text = '',at] = words[3] === '--' ? [words[4],4] : [words[3],3];
      const isTextWhole = isKnown && (isOver || words.length > at + 1),sentences = split(text,isTextWhole);
      if (sentences.length) found.push({sentences,isWhole:isTextWhole,isNext});
    }
    isNext &&= speaks || QUICK.has(words[0]);
  }
  return found;
};

/** The simple commands of a line with the words of each one. isKnown: false for a command with a part that only the shell knows. */
function commandsIn(line, isWhole) {
  const commands = [];
  let words = [],word,quote = '',at = 0,isAfterBar = false;
  const endWord = () => {
    if (word !== undefined) words.push(word);
    word = undefined;
  };
  const endCommand = isOver => {
    // The last word can still grow, and a complete command ends it.
    endWord();
    if (!words.length) return;
    commands.push({words,isOver,isKnown:true,isAfterBar});
    words = [];
    isAfterBar = false;
  };
  // Only the shell knows the rest.
  const stop = () => {
    endWord();
    if (words.length) commands.push({words,isOver:false,isKnown:false,isAfterBar});
    return commands;
  };
  for (; at < line.length; at++) {
    const letter = line[at],next = line[at + 1];
    const isEscape = letter === '\\' && quote !== "'";
    if (isEscape && next === undefined || letter === '$' && quote !== "'" && next === undefined && !isWhole) break;
    if (isEscape) {
      at++;
      if (next !== '\n') word = (word ?? '') + (quote && !ESCAPED.includes(next) ? letter : '') + next;
    } else if (quote !== "'" && FILLED.test(line.slice(at,at + 2)) && !(quote && next === '"')) {
      // A variable does no harm in another command.
      const [name] = VARIABLE.exec(line.slice(at)) ?? [];
      if (!name || isSay(words)) return stop();
      word = (word ?? '') + name;
      at += name.length - 1;
    } else if (quote !== "'" && letter === '`' || !quote && (UNKNOWN.test(line.slice(at,at + 2)) || letter === '#' && word === undefined)) return stop();
    else if (!quote && letter === '&' && (next === '>' || line[at - 1] === '>')) word = (word ?? '') + letter; // 2>&1
    else if (quote) {
      if (letter === quote) quote = ''; else word += letter;
    } else if (letter === '"' || letter === "'") {
      quote = letter;
      word ??= '';
    } else if (END_OF_COMMAND.test(letter)) {
      endCommand(true);
      isAfterBar ||= letter === '|';
    }
    else if (/\s/.test(letter)) endWord();
    else word = (word ?? '') + letter;
  }
  // A text without its last quote is never whole.
  endCommand(isWhole && !quote);
  return commands;
}
function split(text, isWhole) {
  const sentences = [];
  let from = 0;
  for (const {index,0:end} of text.matchAll(SENTENCE_END)) {
    const to = index + end.length;
    if (text.slice(from,to).trim().length < LEAST) continue;
    sentences.push(text.slice(from,to).trim());
    from = to;
  }
  const rest = text.slice(from).trim();
  if (isWhole && rest) sentences.push(rest);
  return sentences;
}
module.exports.split = split;
