// Until 2027-01-01 the terminals had themes of their own. A choice from that time becomes the palette of the terminals.
const KEY = 'circus.terminals.look';
const palettes = {
  paper:'Paper',warm:'Paper','github-light':'GitHub','github-dark':'GitHub',latte:'Catppuccin',mocha:'Catppuccin',
  'solarized-light':'Solarized','solarized-dark':'Solarized','gruvbox-light':'Gruvbox',dawn:'Rosé Pine',rose:'Rosé Pine',
  everforest:'Everforest',graphite:'Graphite',ink:'Mist',moss:'Sage','one-dark':'One',dracula:'Dracula',nord:'Nord',
  tokyo:'Tokyo Night',monokai:'Monokai Pro',kanagawa:'Kanagawa'
};

/** Takes the old choice out of the storage. Returns the fields {terminals, terminalMode} of a theme, or null. */
module.exports = function takeFormer(storage,mode) {
  let look;
  try {look = JSON.parse(storage.getItem(KEY))} catch {}
  if (!look || !['follows','always','light','dark'].some(key => Object.hasOwn(look,key))) return null;
  const {follows = true,always = 'light',light = 'paper',dark = 'warm',...rest} = look;
  const now = follows ? mode.toLowerCase() : always,sides = now === 'dark' ? [dark,light] : [light,dark];
  // One palette has both sides. The side in use counts, if the user chose it.
  const chosen = sides.find(id => !['paper','warm'].includes(id));
  try {storage.setItem(KEY,JSON.stringify(rest))} catch {return null}
  if (!chosen && follows) return null;
  // No state: a state shows one old choice, and checks/themes.test.mjs has the others.
  return {terminals:palettes[chosen] ?? 'Auto',terminalMode:follows ? 'Auto' : always === 'dark' ? 'Dark' : 'Light'};
};
