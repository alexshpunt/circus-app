// Writes src/built-in/emoji/data.js from the package emojibase-data. Run it for a newer version of the package:
//   npm pack emojibase-data && tar xf emojibase-data-*.tgz && node src/built-in/emoji-data.mjs package
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Windows has no picture for a newer one. */
const NEWEST = 15.1;
const GROUPS = {0:'Smileys',1:'People',3:'Animals and nature',4:'Food and drink',5:'Travel and places',6:'Activities',7:'Objects',8:'Symbols',9:'Flags'};
// Windows shows two letters in the place of the flag of a country.
const COUNTRY = /^\u{1F1E6}|[\u{1F1E6}-\u{1F1FF}]{2}|\u{E007F}/u;

const [folder] = process.argv.slice(2);
const read = language => JSON.parse(readFileSync(join(folder,language,'data.json'),'utf8'));
const russian = new Map(read('ru').map(emoji => [emoji.hexcode,emoji]));

function lineOf({emoji,label,tags = [],hexcode}) {
  const own = russian.get(hexcode),plain = text => text.toLowerCase().replaceAll('ё','е');
  const name = plain(own?.label ?? ''),known = new Set([...label.split(' '),...name.split(' ')]);
  const words = plain([...tags,...own?.tags ?? []].join(' ')).split(/[\s,:«»()]+/);
  return [emoji,label,name,[...new Set(words)].filter(word => word && !known.has(word)).join(' ')].join('|');
}
const groups = Object.entries(GROUPS).map(([number,name]) => {
  const own = read('en').filter(({group,version,emoji}) => group === Number(number) && version <= NEWEST && !COUNTRY.test(emoji));
  return `  [${JSON.stringify(name)},${JSON.stringify(own.sort((a,b) => a.order - b.order).map(lineOf).join('\t'))}]`;
});
writeFileSync(new URL('./emoji/data.js',import.meta.url),`// Written by ../emoji-data.mjs from emojibase-data (MIT). [[group, "emoji|name|name in Russian|other words of both" with tabs between]]
module.exports = [
${groups.join(',\n')}
];
`);
