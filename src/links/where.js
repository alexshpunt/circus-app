// Where a link leads, in full. Its text comes from an agent or a file, and can name another place than its address.
const pathFrom = require('links/path');
const lineOf = require('links/line');
const {plain,shown,isFull,folderOf} = require('links/names');
const WEB = /^https?:/i,SCHEME = /^[a-z][a-z\d+.-]+:/i;
// Signs that look like nothing or turn the text around. An address shows them as codes.
const HIDDEN = /[\p{C}\p{Z}]/gu,HIDDEN_IN_NAME = /(?! )[\p{C}\p{Z}]/gu;
// The place of a link counts, and not all its parameters.
const LONGEST = 240;
const places = new WeakMap();

const codeOf = sign => [...new TextEncoder().encode(sign)].map(byte => '%' + byte.toString(16).padStart(2,'0').toUpperCase()).join('');
const shorten = text => text.length > LONGEST ? text.slice(0,LONGEST) + '…' : text;
function readable(address) {
  try {address = decodeURI(address)} catch {}
  return address.replace(HIDDEN,codeOf);
}

/** The links below this element name files from here. from(): {folder, name}, the project and the document in it, if any. */
function setPlace(element,from) {
  places.set(element,from);
}
function placeOf(element) {
  for (let at = element; at; at = at.parentElement) if (places.has(at)) return places.get(at)();
  return {};
}

/** [before, main, after] for the address of a link that stands in this element. The main part is the site or the file. */
function whereTo(href,element) {
  const address = href.trim();
  if (WEB.test(address)) try {
    // The browser writes a host with foreign letters as a code, so it cannot pass for another one.
    const {protocol,username,host,pathname,search,hash} = new URL(address);
    return [protocol + '//' + (username && shorten(readable(username)) + '…@'),host,shorten(readable((pathname === '/' ? '' : pathname) + search + hash))];
  } catch {}
  const {path,line} = lineOf(address.replace(/#L(\d+)(?:-L?\d+)?$/,':$1'));
  if (!address || /^(#|\/\/)/.test(address) || SCHEME.test(path)) return ['',shorten(readable(address)),''];
  const {folder = '',name = ''} = placeOf(element);
  const found = path.startsWith('~') ? path : pathFrom(name || 'x',path,folder) ?? path;
  const isWhole = isFull(found) || found.startsWith('~') || !folder;
  const full = shown(isWhole ? found : plain(folder).replace(/\/$/,'') + '/' + found).replace(HIDDEN_IN_NAME,codeOf);
  const before = folderOf(full),from = before || isFull(full) ? before.length + 1 : 0;
  return [full.slice(0,from),full.slice(from),line ? ':' + line : ''];
}
module.exports = {whereTo,setPlace};
