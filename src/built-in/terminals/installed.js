// The fonts of this computer with letters of one width. The browser lists them only when the user permits it.
// Without the list, the page measures whether a font of a known name draws.
const KNOWN = ['Cascadia Mono','Cascadia Code','Consolas','Fira Code','Hack','Iosevka','IBM Plex Mono','Source Code Pro','Geist Mono','Roboto Mono',
  'Ubuntu Mono','Inconsolata','Victor Mono','MesloLGS NF','SF Mono','Menlo','Monaco','DejaVu Sans Mono','Courier New','Lucida Console'];

const canvas = document.createElement('canvas').getContext('2d');
function widthOf(text, family, base) {
  canvas.font = `100px "${family.replace(/["\\]/g,'')}",${base}`;
  return canvas.measureText(text).width;
}
// Without the font the two fallbacks draw, and their widths differ.
const isInstalled = family => ['serif','monospace'].map(base => widthOf('Wing mill 0',family,base)).every((width,_,[first]) => width === first);
const isMono = family => Math.abs(widthOf('iiii',family,'serif') - widthOf('WWWW',family,'serif')) < 1;

let listed;
/** Reads the full list. Resolves to false when the user or the browser refuses. */
async function readAll() {
  try {
    const fonts = await window.queryLocalFonts();
    if (!fonts.length) return false;
    listed = [...new Set(fonts.map(({family}) => family))].filter(isMono).sort((a,b) => a.localeCompare(b));
    return true;
  } catch { return false; }
}
async function readIfPermitted() {
  const answer = await navigator.permissions?.query({name:'local-fonts'}).catch(() => null);
  if (answer?.state === 'granted') await readAll();
}
module.exports = {isInstalled,isMono,readAll,readIfPermitted,
  all:() => listed ?? KNOWN.filter(isInstalled).sort((a,b) => a.localeCompare(b)),
  hasMore:() => !listed && 'queryLocalFonts' in window};
