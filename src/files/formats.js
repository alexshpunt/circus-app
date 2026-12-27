// The files that Files can show with a view of their own. The extension says which one. Without it the bytes tell
// whether the file is text.
const FORMATS = {
  picture:{png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',avif:'image/avif',bmp:'image/bmp',ico:'image/x-icon',
    svg:'image/svg+xml',gif:'image/gif',apng:'image/apng'},
  film:{mp4:'video/mp4',m4v:'video/mp4',mov:'video/mp4',webm:'video/webm',mkv:'video/webm',ogv:'video/ogg'},
  sound:{mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg',oga:'audio/ogg',opus:'audio/ogg',m4a:'audio/mp4',aac:'audio/aac',flac:'audio/flac',weba:'audio/webm'},
  html:{html:'text/html',htm:'text/html'}
};
// These pictures can have many frames. Then they are a film.
const MOVING = /\.(gif|webp|apng|png)$/i;

/** {kind, type}, or nothing for a file that its bytes have to explain. */
function formatOf(path) {
  const extension = /\.(\w+)$/.exec(path)?.[1].toLowerCase();
  for (const [kind,types] of Object.entries(FORMATS)) if (Object.hasOwn(types,extension)) return {kind,type:types[extension]};
}
const textKind = path => /\.(md|markdown)$/i.test(path) ? 'markdown' : 'text';

/** The encoding of a text, or nothing when the bytes are no text. `whole` says that no more bytes follow. */
function encodingOf(bytes,whole) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return 'utf-16le';
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return 'utf-16be';
  if (bytes.includes(0)) return;
  try {
    new TextDecoder('utf-8',{fatal:true}).decode(bytes,{stream:!whole});
    return 'utf-8';
  } catch {}
}

const UNITS = ['bytes','KB','MB','GB','TB'];
function sizeText(bytes) {
  let unit = 0;
  for (; bytes >= 1000 && unit < UNITS.length - 1; unit++) bytes /= 1024;
  return `${unit && bytes < 10 ? bytes.toFixed(1) : Math.round(bytes)} ${UNITS[unit]}`;
}

module.exports = {formatOf,textKind,encodingOf,sizeText,MOVING};
