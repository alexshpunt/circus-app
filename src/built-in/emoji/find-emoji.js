// Finds emoji by the start of words in English and Russian.
const all = require('./data').map(([name,lines]) => ({name,emoji:lines.split('\t').map(line => {
  const [sign,title,more] = line.split('|');
  return {sign,title,words:title.toLowerCase().split(/[\s:]+/),more:more.split(' ')};
})}));
const bySign = new Map(all.flatMap(({emoji}) => emoji).map(one => [one.sign,one]));

/** All emoji with every word of the text. Those with the words in their name come first. */
function find(text) {
  const asked = text.toLowerCase().replaceAll('ё','е').split(/\s+/).filter(Boolean);
  const has = (words,start) => words.some(word => word.startsWith(start));
  const named = [],others = [];
  for (const one of bySign.values()) {
    if (asked.every(start => has(one.words,start))) named.push(one);
    else if (asked.every(start => has(one.words,start) || has(one.more,start))) others.push(one);
  }
  return [...named,...others];
}

module.exports = {groups:all,find,of:sign => bySign.get(sign)};
