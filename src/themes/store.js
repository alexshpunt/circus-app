// A window keeps a snapshot, not a pointer to a saved theme. Undo also works for an unnamed choice.
const {defaults,choices,isColor,validate,parse,encode} = require('themes/model');
const KEY = 'circus.themes';
const same = (left,right) => left.toLowerCase() === right.toLowerCase();
function checkName(name) {
  if (typeof name !== 'string' || !name.trim() || name.length > 48 || /[{}\x00-\x1f]/.test(name) ||
      choices.style.some(style => same(name,style))) throw new Error('Use a new name of 1 to 48 characters, without braces.');
}

module.exports = function createThemes(page,changed) {
  function read() {
    const state = {current:defaults,previous:null,saved:[]};
    let stored;
    try {stored = JSON.parse(page.localStorage.getItem(KEY))} catch {return state}
    if (!stored) return state;
    try {state.current = validate(stored.current)} catch {}
    try {state.previous = validate(stored.previous)} catch {}
    if (Array.isArray(stored.saved)) for (const entry of stored.saved) {
      try {
        checkName(entry.name);
        state.saved.push({name:entry.name,theme:validate(entry.theme)});
      } catch {} // Keep the other choices if one is damaged.
    }
    return state;
  }
  let state = read();
  const former = require('themes/former-terminals')(page.localStorage,state.current.mode);
  if (former) {
    state.current = {...state.current,...former};
    try {page.localStorage.setItem(KEY,JSON.stringify(state))} catch {}
  }
  page.addEventListener('storage',({key}) => {
    if (key !== KEY && key !== null) return;
    state = read();
    changed();
  });
  const named = name => state.saved.find(item => same(name,item.name));
  function apply(value,name = '') {
    const current = validate(value),saved = [...state.saved];
    if (name) {
      checkName(name);
      if (named(name)) throw new Error('That name is in use. Choose another name.');
      saved.push({name,theme:current});
    }
    const previous = encode(current) === encode(state.current) ? state.previous : state.current;
    const next = {current,previous,saved};
    try {page.localStorage.setItem(KEY,JSON.stringify(next))}
    // No state: the system refused a write to local storage.
    catch {throw new Error('Circus could not save the theme. The current theme did not change.')}
    state = next;
    changed();
  }
  function settings() {
    const field = (key,title,about,values = choices[key],accepts) => ({
      name:'theme.'+key.replace(/[A-Z]/g,letter => '-'+letter.toLowerCase()),title,about,values,accepts,get:() => state.current[key],set:value => apply({...state.current,[key]:value})
    });
    return [
      field('style','Style','Change controls and default mascots. Keep the colors.'),
      field('mode','Mode','Choose the light or dark colors of the palette.'),
      field('palette','Palette','Change the colors of the window, the code and the terminals. Keep the style, mode and accent.'),
      field('code','Colors of code','Use the colors of another palette for code. Auto: the palette of the window.'),
      field('terminals','Colors of the terminals','Use another palette in the terminals. Auto: the palette of the window.'),
      field('terminalMode','Mode of the terminals','Keep the terminals light or dark. Auto: together with the window.'),
      field('icons','Icons','Relief: drawings with light and depth. Flat: the same drawings in plain colors. Line: thin lines in the color of the text. Nerd: the signs of Nerd Fonts, as in a console. Unicode: characters. Pixel: signs of large pixels. Auto: as the style.'),
      field('status','State of an agent','Signs: a sign at the end of the row. Motion: the icon of the agent plays. Auto: as the style.'),
      field('screen','Screen','CRT: the lines and the glow of an old monitor. It shows only in the style Terminal.'),
      field('accent','Accent','Use the palette accent or a hex color such as #3874bc.',['Auto'],isColor),
      {name:'theme.preset',title:'Theme',about:'Replace the whole theme with a base style, a saved name or JSON such as {"style":"Minimal","radius":4}. See circus guide settings.',
        values:[...choices.style,...state.saved.map(item => item.name)],accepts:value => value.trimStart().startsWith('{'),
        get:() => encode(state.current),
        set:value => apply(choices.style.includes(value) ? {style:value} : named(value)?.theme ?? parse(value))}
    ];
  }
  return {apply,settings,get current() {return state.current},get previous() {return state.previous},get saved() {return state.saved}};
};
