// Finds emoji by the start of words in English and Russian.
const wordsOf = text => text.toLowerCase().split(/[\s:,«»()]+/).filter(Boolean);
const all = require('./data').map(([name,lines]) => ({name,emoji:lines.split('\t').map(line => {
  const [sign,title,russian,more] = line.split('|');
  return {sign,title,names:[title,russian].map(wordsOf),more:more.split(' ')};
})}));
const bySign = new Map(all.flatMap(({emoji}) => emoji).map(one => [one.sign,one]));

/** All emoji with every word of the text. The shortest names with these words come first: "fire" before "fire engine". */
function find(text) {
  const asked = wordsOf(text.replaceAll(/ё/gi,'е'));
  if (!asked.length) return [];
  const has = words => asked.every(start => words.some(word => word.startsWith(start)));
  const rank = ({names,more}) => {
    const lengths = names.filter(has).map(words => words.join(' ').length);
    return lengths.length ? Math.min(...lengths) : has([...names.flat(),...more]) ? Infinity : undefined;
  };
  const found = [...bySign.values()].map(one => ({one,rank:rank(one)})).filter(({rank}) => rank !== undefined);
  return found.sort((a,b) => a.rank === b.rank ? 0 : a.rank - b.rank).map(({one}) => one);
}

module.exports = {groups:all,find,of:sign => bySign.get(sign)};
