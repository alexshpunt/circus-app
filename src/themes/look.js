// The same scope can be the window, a chat or a preview inside a chat.
// Each scope sets its own values, even when it previews Circus inside Minimal.
const {own,colorsOf,lightness,readable} = require('themes/palettes');
const roles = ['word','constant','number','string','key','call','name','type','property','note'];

/** The side of the palette that the terminals have: {palette, mode}. */
function terminalSide({mode,palette,terminals = 'Auto',terminalMode = 'Auto'}) {
  return {palette:terminals === 'Auto' ? palette : terminals,mode:terminalMode === 'Auto' ? mode : terminalMode};
}
/** The colors of code, one for each role. They stay legible on the page of the window, also those of another palette. */
function codeColors({mode,palette,code = 'Auto'}) {
  const {page} = colorsOf(palette,mode);
  return colorsOf(code === 'Auto' ? palette : code,mode).code.map(color => color && readable(color,[page],4.5));
}
// The names of text, states and projects. Paper, Mist and Sage have theirs in kit.css.
function inks({palette,mode,accent}) {
  const {page,sidebar,text,muted,code,terminal:{ansi},accent:automatic} = colorsOf(palette,mode),grounds = [page,sidebar];
  const [,red,green,yellow,blue,violet,teal] = ansi,ink = (color,least) => readable(color,grounds,least);
  const values = {
    text:ink(text,8.6),'ink-secondary':ink(text,7.6),muted:ink(muted,6.4),'panel-accent':ink(accent === 'Auto' ? automatic : accent,mode === 'Dark' ? 7.4 : 5.7),
    ok:ink(green,5.1),err:ink(red,5.4),'call-ink':ink(yellow,7.5),'fault-ink':ink(red,6.8),
    'tone-slate':muted,'tone-violet':violet,'tone-blue':blue,'tone-teal':teal,
    'tone-olive':green,'tone-amber':yellow,'tone-coral':code[1],'tone-rose':red
  };
  return own.includes(palette) ? Object.fromEntries(Object.keys(values).map(key => [key,null])) : values;
}

/**
 * A font with each weight between regular and bold. Segoe UI draws 500 as semibold, and only its variable file has more.
 * Windows 10 does not have this file: system-ui takes its place there, and names stay semibold.
 */
function addLightFace({fonts,defaultView}) {
  if ([...fonts].some(({family}) => family.includes('Segoe Names'))) return;
  fonts.add(new defaultView.FontFace('Segoe Names',"local('Segoe UI Variable Text')",{weight:'300 700'}));
}
const faces = {Classic:"'Segoe UI', system-ui, sans-serif",System:'system-ui, sans-serif',Light:"'Segoe Names', system-ui, sans-serif"};

function paint(root,theme) {
  const {style,mode,palette,accent,mascots = style} = theme;
  const minimal = style === 'Minimal',dark = mode === 'Dark';
  const compact = (theme.spacing ?? (minimal ? 'Compact' : 'Regular')) === 'Compact';
  const typography = theme.typography ?? (minimal ? 'Light' : 'Classic');
  const {page,sidebar,accent:automatic} = colorsOf(palette,mode);
  root.dataset.theme = dark ? 'ink' : 'paper';
  root.dataset.style = style;
  root.dataset.palette = palette;
  // Auto follows the style: Circus plays, Minimal tells.
  const {icons = 'Auto',status = 'Auto'} = theme;
  root.dataset.icons = icons !== 'Auto' ? icons : minimal ? 'Flat' : 'Relief';
  root.dataset.status = status !== 'Auto' ? status : minimal ? 'Signs' : 'Motion';
  if (root.dataset.mascots !== mascots) root.dataset.mascots = mascots;
  const set = (key,value) => root.style.setProperty('--'+key,value ?? '');
  set('corner',theme.radius !== undefined ? theme.radius+'px' : minimal ? '6px' : 'initial');
  set('control-gap',compact ? '6px' : '8px');
  if (typography === 'Light') addLightFace(root.ownerDocument);
  set('ui-face',faces[typography]);
  set('strong',typography === 'Light' ? '500' : '600');
  for (const [key,value] of Object.entries(inks(theme))) set(key,value);
  if (theme.success) set('ok',theme.success);
  if (theme.error) set('err',theme.error);
  const tinted = palette !== 'Paper';
  set('ground-light',lightness(sidebar).toFixed(3));
  set('bg',tinted ? page : null);
  set('sidebar-paper',tinted ? sidebar : null);
  set('accent',accent !== 'Auto' ? accent : tinted ? automatic : null);
  root.toggleAttribute('data-accent',accent !== 'Auto' || tinted);
  for (const [i,color] of codeColors(theme).entries()) set('code-'+roles[i],color ?? 'currentColor');
  const side = terminalSide(theme),{page:ground,terminal:{ink,cursor,ansi}} = colorsOf(side.palette,side.mode);
  // A terminal in the colors of the window has the paper of the panels.
  root.dataset.terminals = side.palette === palette && side.mode === mode ? 'panel' : side.palette+' '+side.mode;
  // Paper is plain in Minimal, see kit.css, and its terminal too.
  const plain = minimal && side.palette === 'Paper';
  set('term-bg',plain ? side.mode === 'Dark' ? '#1c1c1f' : '#ffffff' : ground);
  set('term-fg',plain ? side.mode === 'Dark' ? '#ededf0' : '#1a1a1e' : ink);
  set('term-cursor',cursor);
  set('term-selection-bg',`color-mix(in srgb,${ink} 22%,${ground})`);
  for (const [i,color] of ansi.entries()) set('term-color-'+i,color);
}

module.exports = {paint,codeColors,terminalSide};
