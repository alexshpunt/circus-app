// Files that an agent gives inside of its message, and not by a path: a picture, a sound or a resource as a content block.
// Each one gets an address, such as content:1x2y3z/chart.png. With it an answer names the file as it names one on a disk,
// and index.js shows both the same way. The address comes from the content, so it is the same after a reload.
const createDisk = require('files/disk');
const {extensionOf,formatOf} = require('files/formats');
const {nameOf} = require('embeds/memory');

const START = 'content:';
const PLACE = /!\[([^\]\n]*)\]\(<content:[^>\n]*>\)/g;
const kept = new Map();

// Uint8Array.toBase64 is not in every browser, and one call cannot take the letters of a long text at once.
function toBase64(text) {
  let letters = '';
  for (const byte of new TextEncoder().encode(text)) letters += String.fromCharCode(byte);
  return btoa(letters);
}
const sizeOf = data => Math.floor(data.replace(/=+$/,'').length * 3 / 4);

/** The name with an extension that fits its type, because the extension decides how a file shows. */
function fullName(name, type) {
  const extension = extensionOf(type);
  if (!extension || name.toLowerCase().endsWith('.' + extension)) return name;
  const known = formatOf(name),wanted = formatOf('x.' + extension);
  return (wanted ? known?.kind === wanted.kind : /\.\w+$/.test(name)) ? name : `${name}.${extension}`;
}

/** Keeps a file and returns its address. data: Base64, or text. uri: the name that the agent has for it. */
function keep({name,type,data,text,uri}) {
  const own = fullName(name.split(/[\\/]/).filter(Boolean).at(-1) || 'File',type),content = data === undefined ? text : data.replace(/\s+/g,'');
  const path = `${START}${nameOf(content)}${content.length.toString(36)}/${own}`;
  if (!kept.has(path)) kept.set(path,{content,isText:data === undefined,type,uri});
  return path;
}
const dataOf = ({content,isText}) => isText ? toBase64(content) : content;
/** What Copy gives for a file that has no path. */
function addressOf(path) {
  const {type,uri,...file} = kept.get(path);
  return uri || `data:${type || ''};base64,${dataOf(file)}`;
}

const actions = {
  find:({name}) => kept.has(name) ? {path:name,size:sizeOf(dataOf(kept.get(name))),modified:0} : null,
  read({path,from}) {
    const file = kept.get(path);
    if (!file) return null;
    const data = dataOf(file);
    return {data:from ? '' : data,size:sizeOf(data)};
  }
};
/** These files as a disk, see files/disk.js. */
const disk = createDisk({system:{file:async (action, request) => actions[action](request)},folder:() => '',machine:() => 'content'});

/** The text of an answer for a place outside of the chat, where nobody has these files. */
const withoutGiven = text => text.replace(PLACE,(_,words) => words && `*${words}*`);

module.exports = {keep,addressOf,disk,withoutGiven,isGiven:address => address.startsWith(START)};
