// How the terminals look. One set of choices for all terminals of all chats.
const {KEY,read,write,builtIn:BUILT_IN} = require('./stored-look');
const FACE = 'CircusJetBrainsMono';

/** Returns {builtIn, get(), set(changes), watch(run), ready(), fontOf(look)}. builtIn: the font that comes with Circus. ready() resolves when it can be measured. */
module.exports = function createLook() {
  const watchers = new Set(),face = new FontFace(FACE,`url(${require('./fonts').jetbrains})`,{weight:'300 700'});
  document.fonts.add(face);
  let look = read();
  const tell = () => watchers.forEach(run => run(look));
  // Another chat or window changed it.
  window.addEventListener('storage',({key}) => {
    if (key !== KEY) return;
    look = read();
    tell();
  });
  const page = document.documentElement;
  // The theme of Circus gives the colors, see themes/look.js.
  new MutationObserver(tell).observe(page,{attributeFilter:['data-theme','data-palette','data-terminals']});
  const chatFont = () => getComputedStyle(document.getElementById('main')).getPropertyValue('--mono') || 'monospace';
  return {
    builtIn:BUILT_IN,
    get:() => look,
    set(changes) {
      look = {...look,...changes};
      write(look);
      tell();
    },
    watch(run) { watchers.add(run); },
    ready:() => Promise.all([face.load(),document.fonts.load('13px RunnerMono').catch(() => {})]),
    /** Returns {family, size, row, space} for CSS. space: between two letters. A row has whole pixels, or lines between two rows of a box show. The font of the chat stands behind each other one and has the signs of the prompts. */
    fontOf({font,size,line,letter}) {
      const letters = size === 'chat' ? 'var(--mono-size,11.5px)' : size + 'px';
      const own = font === 'chat' ? '' : `"${font === BUILT_IN ? FACE : font.replace(/["\\]/g,'')}",`;
      return {family:own + chatFont(),size:letters,row:`round(${letters} * ${line / 100},1px)`,space:`calc(1ch * ${(letter - 100) / 100})`};
    }
  };
};
