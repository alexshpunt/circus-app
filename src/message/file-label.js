// The name of a file in a message, with its sign and its size.
const {withGlyph} = require('themes/glyphs');
const SIGNS = {
  video:'M3 5h12v14H3z M15 10l6-4v12l-6-4',
  audio:'M9 18V5l11-2v13M9 18a3 3 0 1 1-3-3h3m11 1a3 3 0 1 1-3-3h3',
  file:'M5 2h9l5 5v15H5z M14 2v6h5 M9 13h6m-6 4h4'
};
const GLYPHS = {video:'video',audio:'headphones',file:'file'};
function sizeOf(bytes) {
  if (bytes < 1024) return bytes + ' B';
  return bytes < 1048576 ? Math.ceil(bytes / 1024) + ' KB' : (bytes / 1048576).toFixed(1) + ' MB';
}
/** The content of a `.filename`. media: video, audio or nothing. */
module.exports = ({name,media = 'file',size,esc}) =>
  withGlyph(`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SIGNS[media]}"/></svg>`,GLYPHS[media]) + `<span>${esc(name)}</span><small>${sizeOf(size)}</small>`;
