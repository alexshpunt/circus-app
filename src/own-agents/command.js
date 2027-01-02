// A command as the user types it in one line, and as the list of its words.

/** Quotes keep spaces in a word. A backslash is a part of the word, because paths of Windows have it. */
function wordsOf(line) {
  const words = [];
  let word,quote = '';
  for (const char of line) {
    if (quote ? char === quote : char === '"' || char === "'") {
      quote = quote ? '' : char;
      word ??= '';
    } else if (!quote && /\s/.test(char)) {
      if (word !== undefined) words.push(word);
      word = undefined;
    } else word = (word ?? '') + char;
  }
  return word === undefined ? words : [...words,word];
}
const quoted = word => word && !/[\s"']/.test(word) ? word : word.includes('"') ? `'${word}'` : `"${word}"`;
const lineOf = words => words.map(quoted).join(' ');

const RUNNERS = /^(npx|uvx|node|python3?|bunx?|deno|docker|run|-.*)$/;
/** The name in /opt/my-agent/bin/my-agent.js acp is My agent, and the one in npx -y @team/agent@latest is Agent. */
function nameFrom(words) {
  const program = words.find(word => !RUNNERS.test(word)) ?? '';
  const name = program.replace(/(.)@[\w.]+$/,'$1').split(/[\\/]/).at(-1).replace(/\.\w+$/,'').replace(/[-_]+/g,' ').trim();
  return name && name[0].toUpperCase() + name.slice(1);
}
/** The name for commands, such as my-agent. */
const idFrom = name => name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');

/** NAME=value on each line. Returns undefined if a line is not so. */
function variablesOf(text) {
  const lines = text.split('\n').map(line => line.trim()).filter(Boolean).map(line => line.match(/^([A-Za-z_]\w*)\s*=\s*(.*)$/));
  return lines.every(Boolean) ? Object.fromEntries(lines.map(([,name,value]) => [name,value])) : undefined;
}
module.exports = {wordsOf,lineOf,nameFrom,idFrom,variablesOf};
