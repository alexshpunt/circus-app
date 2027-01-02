// The sets of icons that are characters: Nerd Fonts, Unicode and Pixel. They are in no font, so nobody has to install one.
// An icon keeps its one drawing with lines. In such a set the drawing is clear, and its box is a mask with the character.
const sets = require('themes/glyph-sets');
const keys = Object.keys(sets).filter(key => key !== 'logos');
const keyOf = name => name.replace(/([a-z])([A-Z])/g,'$1-$2').toLowerCase().replace(/[^a-z0-9]+/g,'-');
const has = key => Object.hasOwn(sets.Nerd,key) || Object.hasOwn(sets.logos,key);
// --glyph-on is empty in these sets. In all others it has no value, so none of these lines counts.
const style = key => `mask:var(--glyph-on) var(--glyph-${key}) center/contain no-repeat;background:var(--glyph-on) currentColor;stroke-opacity:var(--glyph-on) 0;fill-opacity:var(--glyph-on) 0`;

/** The SVG of an icon with the character of this name. Without one it stays as it is, and shows its lines in these sets too. */
function withGlyph(svg,name) {
  const key = keyOf(name);
  if (!has(key)) return svg;
  return /^[^]*?<svg[^>]* style="/.test(svg) ? svg.replace(/(<svg[^>]* style=")/,`$1${style(key)};`) : svg.replace('<svg',`<svg style="${style(key)}"`);
}
/** The character as a picture for the mask of a CSS rule, and the other picture in all other sets. */
const glyphImage = (name,other) => `var(--glyph-${keyOf(name)},${other})`;

function picture(set,key) {
  const own = sets[set][key],side = own && set === 'Pixel' ? 24 : 16;
  return `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${side} ${side}'${side === 24 ? " shape-rendering='crispEdges'" : ''}%3E%3Cpath d='${own ?? sets.logos[key]}'/%3E%3C/svg%3E")`;
}
/** Gives the characters of a set to everything inside of root. set: nothing for the sets that are drawings. */
function useGlyphs(root,set) {
  if (root.dataset.glyphs === set) return;
  for (const key of [...Object.keys(sets.Nerd),...Object.keys(sets.logos)]) {
    if (set) root.style.setProperty('--glyph-' + key,picture(set,key));
    else root.style.removeProperty('--glyph-' + key);
  }
  if (set) root.dataset.glyphs = set;
  else delete root.dataset.glyphs;
}

module.exports = {keys,has:name => has(keyOf(name)),withGlyph,glyphImage,useGlyphs};
