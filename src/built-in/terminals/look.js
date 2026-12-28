// How the terminals look. One set of choices for all terminals of all chats.
const KEY = 'circus.terminals.look',ROW = 19;
// Without a choice the text is that of the code in the chat: the same font and the same size.
const NORMAL = {colors:'circus',font:'chat',size:'chat',typing:'free'};
const BUILT_IN = 'JetBrains Mono',FACE = 'CircusJetBrainsMono';

function read() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; }
}

/** Returns {get(), set(changes), watch(run), ready(), fontOf(look)}. ready() resolves when the font can be measured. */
module.exports = function createLook() {
  const watchers = new Set(),face = new FontFace(FACE,`url(${require('./fonts').jetbrains})`,{weight:'300 700'});
  document.fonts.add(face);
  let look = {...NORMAL,...read()};
  const tell = () => watchers.forEach(run => run(look));
  // Another chat or window changed it.
  window.addEventListener('storage',({key}) => {
    if (key !== KEY) return;
    look = {...NORMAL,...read()};
    tell();
  });
  const chatFont = () => getComputedStyle(document.getElementById('main')).getPropertyValue('--mono') || 'monospace';
  return {
    get:() => look,
    set(changes) {
      look = {...look,...changes};
      try { localStorage.setItem(KEY,JSON.stringify(look)); } catch {}
      tell();
    },
    watch(run) { watchers.add(run); },
    ready:() => Promise.all([face.load(),document.fonts.load('13px RunnerMono').catch(() => {})]),
    /** Returns {family, size, row} for CSS. The font of the chat stands behind each other one and has the signs of the prompts. */
    fontOf({font,size}) {
      const own = font === 'chat' ? '' : `"${font === BUILT_IN ? FACE : font.replace(/["\\]/g,'')}",`;
      return {family:own + chatFont(),size:size === 'chat' ? 'var(--mono-size,11.5px)' : size + 'px',row:(size === 'chat' ? ROW : Math.round(size * 1.45)) + 'px'};
    }
  };
};
