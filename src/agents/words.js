// What an agent says for itself, as one line of plain text: the tooltip of a chat shows it. A command would tell how the agent
// works and not on what.
const {plain} = require('find-text');
const LONGEST = 300;
const QUESTION = /^```question[^\n]*\n([^\n]+)/m;
const lines = new WeakMap();

// Inside a sentence the signs go without a gap, or a comma would stand alone.
const line = text => plain(text?.replace(/\*\*|`/g,''));
function lineOf(text) {
  return line(text.replace(/^```[\s\S]*?(?:^```.*$|$(?![\s\S]))/gm,' ').replace(/!\[[^\]\n]*\]\([^)\n]*\)|<\/?[a-z][^>\n]*>/gi,' ')
    .replace(/^\s*(?:[-+]|\d+[.)]|-{3,})\s+/gm,'')).slice(0,LONGEST);
}
// A finished text never changes, and the chat asks for it after each part of the next one.
function wordsOf(response) {
  const {text} = response;
  if (lines.get(response)?.text !== text) lines.set(response,{text,said:lineOf(text),asked:line(QUESTION.exec(text)?.[1])});
  return lines.get(response);
}
/** {said, question}: the last text and the last question of the turn. A text that the agent still writes does not count. */
function lastWords(turn) {
  const texts = (turn?.responses ?? []).slice(0,turn?.streaming ? -1 : undefined).map(wordsOf);
  const said = texts.findLast(({said}) => said)?.said,question = texts.findLast(({asked}) => asked)?.asked;
  return {...(said && {said}),...(question && {question})};
}
module.exports = {lastWords};
