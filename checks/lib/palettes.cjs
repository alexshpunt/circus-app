// What the checks of the themes share.
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {load} = require('../load-modules.mjs');
const {joinModules,readModules} = require('../../src/modules.mjs');

const {choices} = load('themes/model');
// A browser needs a second for each palette, so a run takes those of Circus and the coding palettes with the most muted
// and with the brightest colors. After a change of the surfaces in kit.css run it with PALETTES=all.
const few = ['Paper','Mist','Sage','Solarized','Dracula','Nord'];
const palettes = process.env.PALETTES === 'all' ? choices.palette : few;

/** A palette of another project: its page and its sidebar are as near to each other as there. */
const isBorrowed = palette => !load('themes/palettes').own.includes(palette);
/** The root with a theme, as a selector. */
const rootWith = ({style,palette,mode}) =>
  `html[data-style=${style}][data-palette="${palette}"][data-theme=${mode === 'Light' ? 'paper' : 'ink'}]`;

const read = file => readFileSync(join(__dirname,'../../src',file),'utf8');
/** A script that gives a page the function paintTheme(root, theme). */
const painter = `{const require = ${joinModules(readModules(read,['themes/palettes','themes/glyph-sets','themes/glyphs','themes/look']))};
window.paintTheme = require('themes/look').paint}`;

module.exports = {choices:{...choices,palette:palettes},rootWith,isBorrowed,painter};
