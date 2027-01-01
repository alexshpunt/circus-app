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
  // No state: these descriptions and choices are for hc settings in the terminal.
  function settings() {
    const field = (key,title,about,values = choices[key],accepts) => ({
      name:'theme.'+key,title,about,values,accepts,get:() => state.current[key],set:value => apply({...state.current,[key]:value})
    });
    return [
      field('style','Style','Change controls and default mascots. Keep the colors.'),
      field('mode','Mode','Choose the light or dark colors of the palette.'),
      field('palette','Palette','Change the palette. Keep the style, mode and accent.'),
      field('accent','Accent','Use the palette accent or a hex color such as #3874bc.',['Auto'],isColor),
      {name:'theme.preset',title:'Theme',about:'Replace the whole theme with a base style, a saved name or JSON such as {"style":"Minimal","radius":4}. See hc guide settings.',
        values:[...choices.style,...state.saved.map(item => item.name)],accepts:value => value.trimStart().startsWith('{'),
        get:() => encode(state.current),
        set:value => apply(choices.style.includes(value) ? {style:value} : named(value)?.theme ?? parse(value))}
    ];
  }
  return {apply,settings,get current() {return state.current},get previous() {return state.previous},get saved() {return state.saved}};
};
