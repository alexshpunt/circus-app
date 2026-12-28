// The fonts of this computer. The page cannot list them, but it can measure whether one of them draws.
const KNOWN = ['Cascadia Mono','Cascadia Code','Consolas','Fira Code','Hack','Iosevka','IBM Plex Mono','Source Code Pro','Geist Mono','Roboto Mono',
  'Ubuntu Mono','Inconsolata','Victor Mono','MesloLGS NF','SF Mono','Menlo','Monaco','DejaVu Sans Mono'];

const canvas = document.createElement('canvas').getContext('2d');
function widthOf(text, family, base) {
  canvas.font = `100px "${family.replace(/["\\]/g,'')}",${base}`;
  return canvas.measureText(text).width;
}
// Without the font the two fallbacks draw, and their widths differ.
const isInstalled = family => ['serif','monospace'].map(base => widthOf('Wing mill 0',family,base)).every((width,_,[first]) => width === first);
const isMono = family => Math.abs(widthOf('iiii',family,'serif') - widthOf('WWWW',family,'serif')) < 1;

module.exports = {known:() => KNOWN.filter(isInstalled),isInstalled,isMono};
