// What a chat has besides its row, as the list of all windows keeps it: Map(key, value).
// draft; comment/<id>: a comment on a file or a page; picture/<hash>: the picture of such comments; extension/<name>/<key>:
// data that an extension keeps for the chat, with null in place of the ID of the chat, because each window has its own IDs.
const extensionData = require('extensions/stored');
const {same:isSameValue,textOf:orderedText} = require('list/same');

// The files of a draft are only in the page where the user added them.
function withoutFiles({content,...node}) {
  const isFile = ({type,attrs}) => type === 'image' && attrs.src.startsWith('attachment:');
  return {...node,...(content && {content:content.filter(each => !isFile(each)).map(withoutFiles)})};
}
function sharedDraft(item) {
  const {text,rich,quoted} = shell.draftOf(item) ?? {};
  return text || quoted ? {text,...(rich && {rich}),...(quoted && {quoted:withoutFiles(quoted)})} : null;
}

// A picture can have some hundred KB, so it is a part of its own that does not move with each change of a comment.
const pictureKeys = new Map();
function pictureKey(url) {
  let key = pictureKeys.get(url);
  if (key) return key;
  // The 53 bits of cyrb53, because the hash of the browser comes too late.
  let one = 0xdeadbeef,two = 0x41c6ce57;
  for (let at = 0;at < url.length;at++) {
    const code = url.charCodeAt(at);
    one = Math.imul(one ^ code,2654435761);
    two = Math.imul(two ^ code,1597334677);
  }
  one = Math.imul(one ^ one >>> 16,2246822507) ^ Math.imul(two ^ two >>> 13,3266489909);
  two = Math.imul(two ^ two >>> 16,2246822507) ^ Math.imul(one ^ one >>> 13,3266489909);
  key = `picture/${(4294967296 * (2097151 & two) + (one >>> 0)).toString(36)}-${url.length}`;
  pictureKeys.set(url,key);
  return key;
}
function addComment(parts, mark) {
  const {url,...shot} = mark.anchor?.shot ?? {};
  if (url) parts.set(pictureKey(url),url);
  const value = url ? {...mark,anchor:{...mark.anchor,shot:{...shot,picture:pictureKey(url)}}} : mark;
  parts.set('comment/' + mark.id,JSON.parse(JSON.stringify(value)));
}
/** The comment of a part with its picture, or nothing while the picture is not here. pictures: Map(key, url). */
function commentWith(value, pictures) {
  const {picture,...shot} = value.anchor?.shot ?? {};
  if (!picture) return value;
  const url = pictures.get(picture);
  return url && {...value,anchor:{...value.anchor,shot:{...shot,url}}};
}

/** The name of a part for data of an extension, and the ID of its chat. Nothing for other data. */
function dataPlace({extension,name}) {
  let names;
  try { names = JSON.parse(name); } catch {}
  const at = Array.isArray(names) ? names.findIndex(one => typeof one === 'string' && get(one)?.type === 'topic') : -1;
  return at < 0 ? undefined : {row:names[at],key:`extension/${extension}/${JSON.stringify(names.with(at,null))}`};
}
/** Where the data of a part is in this window: {extension, name}. */
function dataOf(row, key) {
  const [,extension,names] = key.match(/^extension\/([^/]+)\/(.*)$/s),list = JSON.parse(names);
  return {extension,name:JSON.stringify(list.with(list.indexOf(null),row))};
}
// The names of the data of each chat: Map(row, Map(part, {extension, name})).
let dataNames;
function dataNamesOf(row) {
  if (!dataNames) {
    dataNames = new Map();
    extensionData.all().forEach(noteData);
  }
  return dataNames.get(row) ?? dataNames.set(row,new Map()).get(row);
}
/** Returns the ID of the chat that has this data, if there is one. */
function noteData(place) {
  const {row,key} = dataPlace(place) ?? {};
  if (row) dataNamesOf(row).set(key,place);
  return row;
}

function chatParts(item) {
  const parts = new Map(),draft = sharedDraft(item);
  if (draft) parts.set('draft',draft);
  for (const mark of shell.commentsOf(item)) addComment(parts,mark);
  for (const [key,{extension,name}] of dataNamesOf(item.id)) {
    const value = extensionData.get(extension,name);
    if (value !== undefined) parts.set(key,value);
  }
  return parts;
}
// Each window chooses for itself how it shows the text, so `rich` alone is no change. The key of a picture is its content.
const contentKey = (key, value) => !value ? '' : key.startsWith('picture/') ? key
  : key === 'draft' ? orderedText([value.text ?? '',value.quoted]) : orderedText(value);
const isSamePart = (key, one, other) => contentKey(key,one) === contentKey(key,other);
