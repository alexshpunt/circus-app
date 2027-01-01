// The same scope can be the window, a chat or a preview inside a chat.
// Each scope sets its own values, even when it previews Circus inside Minimal.
const palettes = {
  Paper:['#fffdf9','#f5efe4','#3b82f6','#282828','#1d2021','#d8a657'],
  Mist:['#fbfcff','#e9eff8','#356cc7','#161b25','#212a39','#93baff'],
  Sage:['#fbfdf9','#e7efe6','#247664','#151e1c','#23312b','#80d7b6']
};

function paint(root,theme) {
  const {style,mode,palette,accent,mascots = style} = theme;
  const minimal = style === 'Minimal',dark = mode === 'Dark';
  const compact = (theme.spacing ?? (minimal ? 'Compact' : 'Regular')) === 'Compact';
  const system = (theme.typography ?? (minimal ? 'System' : 'Classic')) === 'System';
  const [paper,rail,automatic] = palettes[palette].slice(dark ? 3 : 0);
  root.dataset.theme = dark ? 'ink' : 'paper';
  root.dataset.style = style;
  root.dataset.palette = palette;
  if (root.dataset.mascots !== mascots) root.dataset.mascots = mascots;
  const set = (key,value) => root.style.setProperty('--'+key,value ?? '');
  set('corner',theme.radius !== undefined ? theme.radius+'px' : minimal ? '4px' : 'initial');
  set('control-gap',compact ? '6px' : '8px');
  set('ui-face',system ? 'system-ui, sans-serif' : "'Segoe UI', system-ui, sans-serif");
  set('ok',theme.success);
  set('err',theme.error);
  const tinted = palette !== 'Paper';
  set('bg',tinted ? paper : null);
  set('sidebar-paper',tinted ? rail : null);
  set('accent',accent !== 'Auto' ? accent : tinted ? automatic : null);
  root.toggleAttribute('data-accent',accent !== 'Auto' || tinted);
}

module.exports = {paint,palettes};
