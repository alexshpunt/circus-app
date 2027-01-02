// The same scope can be the window, a chat or a preview inside a chat.
// Each scope sets its own values, even when it previews Circus inside Minimal.
const {own,colorsOf,lightness,readable} = require('themes/palettes');
const glyphs = require('themes/glyphs');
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
const faces = {Classic:"'Segoe UI', system-ui, sans-serif",System:'system-ui, sans-serif',Light:"'Segoe Names', system-ui, sans-serif",
  Mono:"'FiraCode NFM','Fira Code','Cascadia Mono',Consolas,'DejaVu Sans Mono',monospace"};

function paint(root,theme) {
  const {style,mode,palette,accent,mascots = style} = theme;
  const flat = style !== 'Circus',terminal = style === 'Terminal',dark = mode === 'Dark';
  const compact = (theme.spacing ?? (flat ? 'Compact' : 'Regular')) === 'Compact';
  const typography = theme.typography ?? (terminal ? 'Mono' : flat ? 'Light' : 'Classic');
  const {page,sidebar,accent:automatic} = colorsOf(palette,mode);
  root.dataset.theme = dark ? 'ink' : 'paper';
  root.dataset.style = style;
  root.toggleAttribute('data-flat',flat);
  root.dataset.screen = terminal && theme.screen || 'Clean';
  root.dataset.palette = palette;
  // Auto follows the style: Circus plays, Minimal tells.
  const {icons = 'Auto',status = 'Auto'} = theme;
  const drawn = icons !== 'Auto' ? icons : terminal ? 'Nerd' : flat ? 'Flat' : 'Relief',isGlyphs = glyphs.keys.includes(drawn);
  // An icon without a character shows its lines.
  root.dataset.icons = isGlyphs ? 'Line' : drawn;
  glyphs.useGlyphs(root,isGlyphs ? drawn : undefined);
  root.dataset.status = status !== 'Auto' ? status : flat ? 'Signs' : 'Motion';
  if (root.dataset.mascots !== mascots) root.dataset.mascots = mascots;
  const set = (key,value) => root.style.setProperty('--'+key,value ?? '');
  set('corner',theme.radius !== undefined ? theme.radius+'px' : terminal ? '0px' : flat ? '6px' : 'initial');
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
  // The prompt of the message field is a picture, so it takes its color here.
  const prompt = accent !== 'Auto' ? accent : tinted ? automatic : dark ? '#3ddc84' : '#0a6e38';
  set('prompt',terminal ? `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 12' fill='none' stroke='${prompt.replace('#','%23')}' stroke-width='2.2'%3E%3Cpath d='M1.5 1.5 6 6l-4.5 4.5'/%3E%3C/svg%3E")` : null);
  for (const [i,color] of codeColors(theme).entries()) set('code-'+roles[i],color ?? 'currentColor');
  const side = terminalSide(theme),{page:ground,terminal:{ink,cursor,ansi}} = colorsOf(side.palette,side.mode);
  // A terminal in the colors of the window has the paper of the panels.
  root.dataset.terminals = side.palette === palette && side.mode === mode ? 'panel' : side.palette+' '+side.mode;
  // Paper is plain in Minimal, see kit.css, and its terminal too.
  const plain = flat && side.palette === 'Paper',[night,ink2,day,black] = terminal ? ['#0b0e0c','#cfd8d1','#f7f7f2','#1b1f1c'] : ['#1c1c1f','#ededf0','#ffffff','#1a1a1e'];
  set('term-bg',plain ? side.mode === 'Dark' ? night : day : ground);
  set('term-fg',plain ? side.mode === 'Dark' ? ink2 : black : ink);
  set('term-cursor',cursor);
  set('term-selection-bg',`color-mix(in srgb,${ink} 22%,${ground})`);
  for (const [i,color] of ansi.entries()) set('term-color-'+i,color);
}

module.exports = {paint,codeColors,terminalSide};
