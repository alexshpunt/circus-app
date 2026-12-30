// The files, quotes and links that stand in a text of the agent, without drawing it.
const {formatOf} = require('files/formats');
const lineOf = require('links/line');
const {plain} = require('links/names');
const {RANGE} = require('embeds/markup');
const readHtml = require('embeds/read-html');
// Most messages between two steps have none, and the Markdown of a long chat takes time.
const CAN_HAVE = /\]\(|<[a-z]|:\/\/|\]:/i,WEB = /^https?:/i,SCHEME = /^(?:[a-z][a-z\d+.-]+:|#|\/\/)/i;
const sentences = new Intl.Segmenter(undefined,{granularity:'sentence'});

const decode = address => {try {return decodeURIComponent(address)} catch {return address}};
const fileKind = path => formatOf(path)?.kind === 'picture' ? 'picture' : 'file';

const BLOCKS = new Set('li p td th dd h1 h2 h3 h4 h5 h6'.split(' '));

/** The words of the agent around a link. */
function saidAt(link, words) {
  let block = link;
  while (block && !BLOCKS.has(block.name)) block = block.parent;
  const {from,to} = block ?? link;
  return [...sentences.segment(words.slice(from,to))].findLast(({index}) => index <= link.from - from)?.segment.trim() ?? '';
}
function readFile({'data-path':named,'data-words':words,'data-frame':frame}) {
  // A picture without a frame is a decoration.
  if (frame) return [];
  const path = plain(named),[,file,first,last = first] = RANGE.exec(path) ?? [];
  return [file ? {kind:'quote',path:file,line:Number(first),last:Number(last)} : {kind:fileKind(path),path,words}];
}
function readLink(link, words) {
  const {href:address} = link.attributes;
  if (WEB.test(address)) return [{kind:'link',url:address,title:words.slice(link.from,link.to).trim() || address,said:saidAt(link,words)}];
  const target = lineOf(decode(address));
  return SCHEME.test(target.path) || /[\\/]$/.test(target.path) ? [] : [{kind:fileKind(target.path),...target,path:plain(target.path)}];
}

/**
 * render: the HTML of an answer. Returns named(text): [{kind, path, line, last, words}] in the order of the text, and
 * {kind:'link', url, title, said} for a link of the web. kind: 'picture', 'file' or 'quote', which has the lines of a file.
 */
module.exports = render => function named(text) {
  if (!CAN_HAVE.test(text)) return [];
  const {words,elements} = readHtml(render(text));
  return elements.flatMap(element => {
    const {name,attributes} = element;
    if (attributes['data-embed'] === 'file') return readFile(attributes);
    return name === 'a' && attributes.href !== undefined ? readLink(element,words) : [];
  });
};
