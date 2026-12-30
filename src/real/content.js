// The content blocks of ACP that are no text: a picture, a sound, a link to a file and a resource. An answer and the result
// of a step show each one like the same thing that the agent names by its path, see embeds/index.js.
const {keep} = require('embeds/given');
const {plain} = require('links/names');

const NAMES = {image:'Picture',audio:'Sound',resource:'Resource'};
const WEB = /^https?:\/\//i;
// Circus Core sends the pictures of old steps without their data, because a page of the history would be too large.
const LEFT_OUT = {image:'A picture that the history does not keep',audio:'A sound that the history does not keep'};

const decode = text => {try {return decodeURIComponent(text)} catch {return text}};
const lastName = uri => decode(uri.replace(/[?#].*$/,'').split('/').filter(Boolean).at(-1) ?? '');
/** The path of a file on the machine of the agent, also C:/shop/a.png. */
function pathOf(uri) {
  const [,path] = /^file:\/\/(?:localhost)?(\/[^/].*)$/i.exec(uri ?? '') ?? [];
  return path && plain(decode(path).replace(/^\/(?=[a-z]:[\\/])/i,''));
}
/** {name, uri, type, data or text} of every kind of block. */
function readBlock({type,data,mimeType,uri,name,title,resource}) {
  if (type === 'resource') return {uri:resource?.uri,type:resource?.mimeType,data:resource?.blob,text:resource?.text};
  return {uri:uri ?? undefined,name,title,type:mimeType,data:data || undefined};
}

const places = new WeakMap();
/** What a place in the text needs to show this block (placeOf in embeds/markup.js), or nothing if it is only words. */
function placeFor(block) {
  if (!block || typeof block !== 'object' || !['image','audio','resource_link','resource'].includes(block.type)) return;
  // A step is read again with each part of its result.
  if (!places.has(block)) places.set(block,findPlace(block));
  return places.get(block);
}
function findPlace(block) {
  const {name,title,uri,type,data,text} = readBlock(block),words = title || name || undefined;
  if (data !== undefined || text !== undefined) return {embed:'given',words,
    path:keep({name:uri && !uri.startsWith('data:') && lastName(uri) || name || title || NAMES[block.type],type,data,text,uri})};
  const path = pathOf(uri);
  return path && {embed:'file',path,words};
}

/** The words for a block that has no place. */
function wordsFor(block) {
  if (typeof block.text === 'string') return block.text;
  const {name,title,uri} = readBlock(block),words = title || name;
  if (!uri) return LEFT_OUT[block.type] ?? `[${block.type}]`;
  return words && words !== uri ? `${words}: ${uri}` : uri;
}

// The words of a link in Markdown.
const label = text => text.replace(/[[\]\\`<>\s]+/g,' ').trim();
// A bracket in a name could end the address too early for who only searches the text.
const encode = part => encodeURIComponent(part.toWellFormed()).replaceAll('(','%28').replaceAll(')','%29');
const own = text => `\n\n${text}\n\n`;
function markdownOf(block) {
  if (typeof block.text === 'string') return block.text;
  const place = placeFor(block);
  if (place) {
    const [start,path] = /^(content:)?(.*)$/s.exec(place.path).slice(1);
    return own(`![${label(place.words ?? '')}](<${start ?? ''}${path.split('/').map(encode).join('/')}>)`);
  }
  const {name,title,uri} = readBlock(block);
  if (WEB.test(uri)) return own(`[${label(title || name || uri)}](<${uri.replace(/[<>\s\\]/g,encodeURIComponent)}>)`);
  return own(wordsFor(block).replace(/[<>\s]+/g,' '));
}

const listOf = content => [content ?? []].flat();
module.exports = {
  /** The content of an answer as Markdown. Each file is a paragraph of its own. */
  writeMarkdown:content => listOf(content).map(markdownOf).join(''),
  /** The words of a result, without what shows below them. */
  wordsIn:content => listOf(content).filter(block => !placeFor(block)).map(wordsFor),
  /** What a result shows below its words, as fields of an action or a step. pictures: blocks. files: see placeFor. */
  shownIn(content) {
    const shown = listOf(content).filter(placeFor),isPicture = ({type,data}) => type === 'image' && !!data;
    const pictures = shown.filter(isPicture),files = shown.filter(block => !isPicture(block)).map(placeFor);
    return {...(pictures.length && {pictures}),...(files.length && {files})};
  }
};
