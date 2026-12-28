// The words of a search and the texts that have them: in the sidebar and in a chat.
const escaped = word => word.replace(/[.*+?^$()|[\]\\{}]/g,'\\$&');
const LEAD = 30,LENGTH = 160;

const wordsOf = text => text.toLowerCase().split(/\s+/).filter(Boolean);
/** Every word has to be there, also as a part of another one. */
const fits = (text, words) => {
  const low = text.toLowerCase();
  return words.every(word => low.includes(word));
};
const anyOf = words => new RegExp(words.map(escaped).join('|'),'gi');
/** The text as the user typed it. A line break also stands for a space. */
const phrase = text => new RegExp(wordsOf(text).map(escaped).join('\\s+'),'gi');
/** A Markdown text as one line without its signs. */
const plain = text => String(text ?? '').replace(/\[([^\]]*)\]\([^)]*\)/g,'$1').replace(/^\|[\s:|-]+\|$/gm,'').replace(/[*#|\x60]+/g,' ').replace(/\s+/g,' ').trim();
/** The part of a long text around its first word. */
function quoteOf(text, words) {
  const at = text.search(anyOf(words)),start = at <= LEAD ? 0 : text.indexOf(' ',at-LEAD)+1;
  return (start ? '…' : '')+text.slice(start,start+LENGTH)+(text.length > start+LENGTH ? '…' : '');
}
/** The HTML of a text with its words marked. */
function marked(text, words, esc) {
  if (!words.length) return esc(text);
  let html = '',at = 0;
  for (const {0:hit,index} of text.matchAll(anyOf(words))) {
    html += esc(text.slice(at,index))+'<mark>'+esc(hit)+'</mark>';
    at = index+hit.length;
  }
  return html+esc(text.slice(at));
}
module.exports = {wordsOf,fits,anyOf,phrase,plain,quoteOf,marked};
