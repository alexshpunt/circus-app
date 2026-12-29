// Finds emoji by the start of words in English and Russian.
const wordsOf = text => text.toLowerCase().split(/[\s:,«»()]+/).filter(Boolean);
const all = require('./data').map(([name,lines]) => ({name,emoji:lines.split('\t').map(line => {
  const [sign,title] = line.split('|',2);
  return {sign,title,line};
})}));
const bySign = new Map(all.flatMap(({emoji}) => emoji).map(one => [one.sign,one]));
// Each chat loads this file, and few of them search. So the words wait for the first search.
let words;
const readWords = () => [...bySign.values()].map(one => {
  const [,title,russian,more] = one.line.split('|');
  return {one,names:[title,russian].map(wordsOf),more:more.split(' ')};
});

/** All emoji with every word of the text. The shortest names with these words come first: "fire" before "fire engine". */
function find(text) {
  const asked = wordsOf(text.replaceAll(/ё/gi,'е'));
  if (!asked.length) return [];
  const has = words => asked.every(start => words.some(word => word.startsWith(start)));
  const rank = ({names,more}) => {
    const lengths = names.filter(has).map(words => words.join(' ').length);
    return lengths.length ? Math.min(...lengths) : has([...names.flat(),...more]) ? Infinity : undefined;
  };
  words ??= readWords();
  const found = words.map(entry => ({one:entry.one,rank:rank(entry)})).filter(({rank}) => rank !== undefined);
  return found.sort((a,b) => a.rank === b.rank ? 0 : a.rank - b.rank).map(({one}) => one);
}

module.exports = {groups:all,find,of:sign => bySign.get(sign)};
