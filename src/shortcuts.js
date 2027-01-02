// The IDs stay the same when a menu changes its text. A custom shortcut replaces all the defaults of a command.
const commands = [];
function group(group,rows) {
  for (const [id,name,...defaults] of rows) commands.push({id,name,group,defaults});
}
group('Comments',[
  ['comment','Write a comment on a word or selection','Shift+Click'],
  ['record','Record a comment on a word or selection','Ctrl+Click']
]);
group('Message',[
  ['send','Send or steer','Enter','Ctrl+Enter'],['follow','Send after the work','Alt+Enter'],['newline','New line','Shift+Enter']
]);
group('File',[
  ['window','New Window','Ctrl+Shift+N'],['open','Open Session…','Ctrl+O'],['recent','Open Recent','Ctrl+R'],
  ['export','Export Session…'],['close','Close Window','Ctrl+Shift+W']
]);
group('Edit',[['copy','Copy'],['paste','Paste'],['all','Select All']]);
group('View',[
  ['sidebar','Toggle Sidebar','Ctrl+Alt+B'],['palette','Command Palette…','Ctrl+Shift+P'],
  ['panel','Toggle Side Panel','Ctrl+J'],['draftSide','Move Draft to Side Panel'],['draftBottom','Move Draft to Bottom'],
  ['expand','Expand All Steps'],['collapse','Collapse All Steps'],['summaries','Work Summaries…'],
  ['settings','Settings…','Ctrl+,'],['zoomIn','Zoom In','Ctrl++'],['zoomOut','Zoom Out','Ctrl+-'],['zoomReset','Reset Zoom','Ctrl+0'],
  ['menu','Open Menu in a Standalone Chat','F10'],['renameRow','Rename Chat or Project','F2']
]);
group('Search',[
  ['find','Find in This Chat or Tab','Ctrl+F'],['findAll','Search All Chats or Tabs','Ctrl+Shift+F'],
  ['nextResult','Next Match','F3'],['previousResult','Previous Match','Shift+F3']
]);
group('Tabs',[
  ['newTab','New Tab','Ctrl+T'],['closeTab','Close Tab','Ctrl+W','Ctrl+F4'],['reopenTab','Reopen Closed Tab','Ctrl+Shift+T'],
  ['nextTab','Next Tab','Ctrl+Tab','Ctrl+PageDown'],['previousTab','Previous Tab','Ctrl+Shift+Tab','Ctrl+PageUp'],
  ['moveLeft','Move Tab Left','Ctrl+Shift+PageUp'],['moveRight','Move Tab Right','Ctrl+Shift+PageDown'],
  ...Array.from({length:9},(_,i) => ['tab'+(i+1),i===8?'Last Tab':'Tab '+(i+1),'Ctrl+'+(i+1)])
]);
group('Session',[
  ['rename','Rename Session…'],['compact','Compact Context'],['model','Change Model…','Ctrl+L'],
  ['level','Reasoning Level…','Shift+Tab'],['fork','Fork Session…'],['stop','Stop','Esc'],
  ['restart','Restart Agent'],['latest','Jump to Latest','Ctrl+End'],['copyLast','Copy Last Reply']
]);
group('Formatting',[
  ['strong','Bold','Ctrl+B'],['em','Italic','Ctrl+I'],['strike','Strikethrough','Ctrl+Shift+X'],
  ['code','Inline code','Ctrl+Shift+M'],['link','Link','Ctrl+K'],['clear','Clear formatting','Ctrl+\\'],
  ['paragraph','Text'],['h1','Heading 1'],['h2','Heading 2'],['h3','Heading 3'],['bullet_list','Bullet list'],
  ['ordered_list','Numbered list'],['blockquote','Quote'],['code_block','Code block']
]);
group('Help',[['help','Keyboard Shortcuts'],['about','About Circus']]);

const byId = new Map(commands.map(command => [command.id,command]));
const storage = 'circus.shortcuts';
const listeners = new Set();
// The same reader runs in an isolated HTML document, without access to the settings.
function keyReader() {
  const punctuation = {Comma:',',Period:'.',Slash:'/',Semicolon:';',Quote:"'",Backquote:'`',BracketLeft:'[',
    BracketRight:']',Backslash:'\\',Minus:'-',Equal:'+',NumpadAdd:'+',NumpadSubtract:'-',Space:'Space',NumpadEnter:'Enter'};
  const modifiers = e => (e.metaKey?'Win+':'')+(e.ctrlKey?'Ctrl+':'')+(e.altKey?'Alt+':'')+(e.shiftKey?'Shift+':'');
  function chord(e) {
    if (e.isComposing || ['Control','Meta','Alt','Shift','AltGraph'].includes(e.key)) return '';
    // The key position is the same on English and Russian keyboards. A forwarded key may have no code.
    const forwarded = {pageup:'PageUp',pagedown:'PageDown',tab:'Tab',f4:'F4'};
    const key = forwarded[e.key] ?? punctuation[e.code] ?? /^(?:Key|Digit)(.)$/.exec(e.code)?.[1] ??
      (e.key === 'Escape' ? 'Esc' : e.key === '=' ? '+' : e.key?.length === 1 ? e.key.toUpperCase() : e.key);
    if (!key) return '';
    return (key === '+' ? modifiers(e).replace('Shift+','') : modifiers(e)) + key;
  }
  return {chord,modifiers};
}
const {chord,modifiers} = keyReader();

function invalid(command,value) {
  if (!value) return '';
  if (/^(Win\+|Alt\+Shift\+|Alt\+(Tab|Esc|F4|Space)$|Ctrl\+(Shift\+)?Esc$|Ctrl\+Alt\+(Delete|(Shift\+)?Tab)$)/.test(value))
    return 'Windows uses this shortcut.';
  if (command.group === 'Comments') return /^(Ctrl\+)?(Alt\+)?(Shift\+)?Click$/.test(value) && value !== 'Click' ? '' : 'Hold a modifier and click the field.';
  if (command.defaults.includes(value)) return '';
  if (/^Ctrl\+([ACVXYZ]|Shift\+[ZV]|(Shift\+)?(Arrow(Left|Right|Up|Down)|Home|End))$/.test(value) || value.endsWith('Shift+F10'))
    return 'Text editing or the context menu uses this shortcut.';
  if (/^(Ctrl\+)?(Alt\+)?(Shift\+)?F([1-9]|1\d|2[0-4])$/.test(value)) return '';
  if (!/^(Ctrl\+(Alt\+)?|Alt\+)(Shift\+)?([A-Z0-9,./;'\x60[\]\\+\-]|Enter|Tab|Space|Home|End|PageUp|PageDown|Arrow(Left|Right|Up|Down))$/.test(value))
    return 'Use Ctrl, Alt or a function key.';
  return '';
}
function keys(id,values) {
  return Object.hasOwn(values,id) ? [values[id]].filter(Boolean) : byId.get(id).defaults;
}
function read() {
  let saved;
  try {saved = JSON.parse(localStorage.getItem(storage))} catch {}
  const values = {};
  for (const command of commands) {
    const value = saved?.[command.id];
    if (typeof value === 'string' && !invalid(command,value)) values[command.id] = value;
  }
  // An update can add a command with a default that an older installation already assigned.
  const used = new Set();
  for (const {id} of commands) {
    const choices = keys(id,values);
    if (choices.some(key => used.has(key))) values[id] = '';
    else for (const key of choices) used.add(key);
  }
  return values;
}
const dispatch = new Map();
let values;
update(read());
const key = id => keys(id,values)[0] ?? '';
function owner(value,source = values) {
  return value && commands.find(({id}) => keys(id,source).includes(value))?.id;
}
function problem(id,value,source = values) {
  const command = byId.get(id);
  for (const choice of value === undefined ? command.defaults : [value]) {
    const other = owner(choice,source);
    if (other && other !== id) return choice + ' is used by ' + byId.get(other).name + '.';
    const reason = invalid(command,choice);
    if (reason) return reason;
  }
  return '';
}
function update(next) {
  values = next;
  dispatch.clear();
  for (const {id} of commands) for (const choice of keys(id,next)) dispatch.set(choice,id);
  for (const changed of listeners) changed();
}
// No entry means the defaults, an empty entry means disabled.
function save(id,value) {
  const next = read(),error = problem(id,value,next);
  if (error) return error;
  if (value === undefined) delete next[id];
  else next[id] = value;
  try {localStorage.setItem(storage,JSON.stringify(next))}
  // No state: the browser must refuse a write to local storage.
  catch {return 'Circus could not save the shortcut. Try again.'}
  update(next);
  return '';
}
if (typeof window !== 'undefined') window.addEventListener('storage',event => {
  if (!event.key || event.key === storage) update(read());
});

module.exports = {
  commands,key,problem,save,chord,keyReader,
  keys:id => keys(id,values),
  title:(id,text) => text+(key(id)?' ('+key(id)+')':''),
  action:(id,run,off=false,name=byId.get(id).name) => ({id,name,run,key:key(id),off}),
  command(event) {
    const value = chord(event),id = dispatch.get(value);
    // The keyboard of a phone has no Shift+Enter, and the button sends. No state: the field shows a new line.
    return id === 'send' && value === 'Enter' && document.body.classList.contains('phone') ? 'newline' : id;
  },
  gesture:event => modifiers(event)+'Click',
  click:event => dispatch.get(modifiers(event)+'Click'),
  watch(changed) {
    listeners.add(changed);
    return () => listeners.delete(changed);
  }
};
