// The words of an answer as a voice can say them. The agent wrote them in Markdown for the eyes: a voice would read code,
// paths and signs letter by letter. Each block ends with a pause, and each line of the result is one block.

const FENCE = /^[ \t]*(`{3,}|~{3,})[ \t]*([^\n]*)\n([\s\S]*?)(?:^[ \t]*\1[`~]*[ \t]*$|(?![\s\S]))/gm;
const INLINE_CODE = /(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/g;
const TARGET = '\\((?:<[^>]*>|[^()]|\\([^()]*\\))*\\)';
const PICTURE = new RegExp(`!\\[[^\\]]*\\]${TARGET}`,'g'),LINK = new RegExp(`\\[((?:[^\\[\\]]|\\[[^\\]]*\\])*)\\]${TARGET}`,'g');
const SIGNS = /[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\u200D\uFE0F\u20E3]/gu;
const BULLET = /^\s*(?:[-*+]\s+(?:\[[ xX]\]\s+)?|(?=\d+[.)]\s))/,HEADING = /^\s*#{1,6}\s+/;
const RULE = /^\s*(?:[-*_=]\s*){3,}$|^[\s|:-]*-[\s|:-]*$/;
const ENDED = /[.!?…:;,]["'»”)]*$/;

/** A question of an agent is a code block too, and the user has to answer it. */
const question = body => body.replace(/^(?:Context|For now|Urgent):.*$/gm,'').replace(/\s*\(recommended\)\s*$/gm,' (recommended)').replace(/ \| /g,', ');

module.exports = function spokenWords(markdown) {
  const code = [];
  const text = markdown.replace(/\r/g,'').replace(/<!--[\s\S]*?-->/g,'')
    .replace(FENCE,(_,fence,language,body) => /^question\b/.test(language) ? `\n${question(body)}\n` : '\n\n')
    // What stands in code keeps its signs, such as <div> or a_b.
    .replace(INLINE_CODE,(_,ticks,inside) => `\0${code.push(inside.trim()) - 1}\0`)
    .replace(PICTURE,'').replace(LINK,'$1')
    .replace(/<?\bhttps?:\/\/[^\s<>]*[^\s<>.,;:!?)\]]>?/g,'')
    .replace(/<\/?[a-z][^<>]*>/gi,'')
    .replace(SIGNS,'');
  const blocks = [];
  // Whether the next line goes on with the last block, as in a paragraph that was broken by hand.
  let isOpen = false;
  for (const line of text.split('\n')) {
    if (!line.trim() || RULE.test(line)) {
      isOpen = false;
      continue;
    }
    const quoted = line.replace(/^\s*(?:>\s?)+/,''),isRow = /^\s*\|.*\|\s*$/.test(quoted),isHeading = HEADING.test(quoted),isItem = BULLET.test(quoted);
    const words = (isRow ? quoted.split('|').map(cell => cell.trim()).filter(Boolean).join(', ') : quoted.replace(HEADING,'').replace(BULLET,''))
      .replace(/~~|__|\*+(?=\S)|(?<=\S)\*+/g,'')
      .replace(/(?<![\p{L}\p{N}])_(?=\S)|(?<=\S)_(?![\p{L}\p{N}])/gu,'')
      .replace(/\0(\d+)\0/g,(_,at) => code[at])
      .replace(/\s+/g,' ').replace(/ (?=[.,;:!?])/g,'').trim();
    if (!/[\p{L}\p{N}]/u.test(words)) continue;
    if (isOpen && !isRow && !isHeading && !isItem) blocks.push(`${blocks.pop()} ${words}`);
    else blocks.push(words);
    isOpen = !isRow && !isHeading;
  }
  return blocks.map(block => ENDED.test(block) ? block : `${block}.`).join('\n');
};
