// A draft changes only the two examples. Applying it changes the window and all its chats.
const {defaults,choices,encode,parse} = require('themes/model');
const {paint:showLook,codeColors,terminalSide} = require('themes/look');
const {own,colorsOf} = require('themes/palettes');
const pick = require('settings/pick');
const {createExample} = require('settings/examples');
const {tree,chat} = require('sidebar/samples');
const {logo} = require('circus');
const colors = {Blue:'#3474cd',Violet:'#8753c2',Rose:'#bf4775',Coral:'#c45c36',Gold:'#bc801e',Teal:'#188275'};
const button = (action,name,title,kind = 'minibtn') =>
  `<button type="button" class="${kind}" data-theme-action="${action}" title="${title}">${name}</button>`;
const row = (key,title) => `<div class="settings-row"><span>${title}</span><div>
  <button type="button" class="minibtn settings-pick" data-theme-pick="${key}" title="Choose ${title.toLowerCase()}"></button>
</div></div>`;

// How the values stand in the buttons and menus, where their name alone does not say it.
const words = {code:{Auto:'As the palette'},terminals:{Auto:'As the palette'},terminalMode:{Auto:'As the window'},icons:{Auto:'As the style',Nerd:'Nerd Fonts'},status:{Auto:'As the style'},screen:{CRT:'Old monitor'}};
const dots = colors => colors.map(color => `<span class="theme-swatch" style="background:${color}"></span>`).join('');
/** The colors of a row in the menu of a palette, with the other choices of the draft. */
const swatches = {
  palette(palette,{mode}) {
    const {page,sidebar,accent} = colorsOf(palette,mode);
    return dots([page,sidebar,accent]);
  },
  code(code,draft) {
    const [word,,,string,,call,,type] = codeColors({...draft,code});
    return dots([word,string,call ?? 'currentColor',type ?? 'currentColor']);
  },
  terminals(terminals,draft) {
    const side = terminalSide({...draft,terminals}),{page,terminal:{ansi}} = colorsOf(side.palette,side.mode);
    return `<span class="theme-plate" style="background:${page}">${dots([1,3,2,6,4,5].map(at => ansi[at]))}</span>`;
  }
};
const CODE = `<div class="reply md"><pre><code><span class="code-note">// A retry charges once.</span>
<span class="k">const</span> order = <span class="k">await</span> <span class="code-call">find</span>(id);
<span class="k">if</span> (order.total &gt; <span class="code-number">0</span>) <span class="code-call">charge</span>(<span class="s">'card'</span>);</code></pre></div>`;
const ink = (at,text) => `<span style="color:var(--term-color-${at})">${text}</span>`;
const TERMINAL = `<pre class="theme-terminal">${ink(2,'➜')} ${ink(6,'shop')} ${ink(4,'git:(')}${ink(1,'main')}${ink(4,')')} npm test
${ink(2,'✓')} total.test.ts ${ink(8,'38ms')}
${ink(1,'✗')} refuses a coupon ${ink(3,'6ms')}</pre>`;

module.exports = function createThemeSettings({themes,Pop,esc}) {
  const box = document.createElement('div');
  box.innerHTML = `<h2>Themes</h2><p>Preview a theme here. Apply it to all windows and chats.</p>
    <div class="theme-preview" aria-hidden="true"></div>
    <div class="settings-card">
      ${row('saved','Saved theme')}${row('style','Style')}${row('icons','Icons')}${row('status','State of an agent')}${row('screen','Screen')}${row('mode','Mode')}${row('palette','Palette')}
      <div class="settings-row"><span class="settings-what">Accent<small>No color uses the palette accent.</small></span><form class="theme-accent"></form></div>
      ${row('code','Code')}${row('terminals','Terminal')}${row('terminalMode','Terminal mode')}
    </div>
    <div class="settings-card">
      <div class="settings-row"><label for="themeName">Save as</label><div class="settings-field"><input id="themeName" maxlength="48" placeholder="Optional name"></div></div>
      <div class="settings-row"><span>Theme file</span><div>
        ${button('import','Import','Preview a JSON file')}${button('export','Export','Save the preview as a JSON file')}
        <input hidden type="file" accept=".json,application/json">
      </div></div>
    </div>
    <p class="settings-error" role="alert"></p>
    <div class="settings-actions theme-actions">
      ${button('default','Default','Preview the original Circus theme')}${button('previous','Previous','Preview the last theme')}
      ${button('cancel','Cancel','Discard the preview')}${button('apply','Apply','Apply the preview and save it if it has a name','mainbtn')}
    </div>`;
  const at = selector => box.querySelector(selector);
  const preview = at('.theme-preview'),name = at('#themeName'),file = at('[type=file]'),error = at('[role=alert]');
  const action = key => at('[data-theme-action='+key+']');
  const control = key => at('[data-theme-pick='+key+']');
  const accent = require('color-choice')({colors,choose:value => change({accent:colors[value] ?? (value || 'Auto')})});
  at('.theme-accent').append(accent.element);
  at('.theme-accent').onsubmit = event => event.preventDefault();
  let original,draft,request = 0;
  function showPreview() {
    if (!preview.childElementCount) {
      preview.append(createExample('sidebar',tree(chat('Website','pi',{current:true})+chat('Release notes','codex',{icon:require('action-icons')('document')}))));
      const sample = createExample('chat','<div class="bubble">Ready?</div><div class="settings-actions" style="margin-top:8px"><button title="Edit" class="minibtn">Edit</button><button title="Publish" class="mainbtn">Publish</button></div>');
      const group = document.createElement('div');
      group.className = 'theme-chat';
      group.innerHTML = `<div class="theme-logo">${logo}</div>`;
      group.append(sample);
      preview.append(group,createExample('chat',CODE));
      preview.insertAdjacentHTML('beforeend',TERMINAL);
    }
    showLook(preview,draft);
  }
  function actions() {
    const unchanged = encode(original) === encode(draft) && !name.value.trim();
    action('apply').disabled = unchanged;
    action('cancel').disabled = unchanged && !error.textContent;
    action('previous').disabled = !themes().previous;
  }
  function draw() {
    showPreview();
    actions();
    const saved = themes().saved,match = saved.find(item => encode(item.theme) === encode(draft));
    for (const key of ['saved',...Object.keys(choices)]) {
      const anchor = control(key),list = key === 'saved' ? saved.map(item => item.name) : choices[key];
      const now = key === 'saved' ? match?.name : draft[key],nameOf = label => words[key]?.[label] ?? label;
      // Only Terminal is a screen.
      anchor.closest('.settings-row').hidden = !list.length || key === 'screen' && draft.style !== 'Terminal';
      anchor.innerHTML = pick(esc(nameOf(now ?? 'Choose…')),list.map(label => esc(nameOf(label))));
      const items = list.map((label,i) => ({name:nameOf(label),current:label === now,lead:swatches[key]?.(label,draft) ?? '',
        run:() => key === 'saved' ? reset(saved[i].theme) : change({[key]:label})}));
      // First the palettes of Circus, then those of other projects.
      if (swatches[key]) items.splice(list.indexOf(own.at(-1))+1,0,{sep:true});
      anchor.onclick = () => Pop.open({anchor,width:swatches[key] ? 260 : 220,items,onPick:item => item.run(),
        ...swatches[key] && {filter:true,placeholder:'Find a palette…'}});
    }
    accent.show(Object.keys(colors).find(key => colors[key] === draft.accent) ?? (draft.accent === 'Auto' ? '' : draft.accent));
  }
  function change(fields) {
    request++;
    error.textContent = '';
    draft = {...draft,...fields};
    draw();
  }
  function reset(value,keepName = false) {
    if (!keepName) name.value = '';
    accent.open(false);
    draft = value;
    change({});
  }
  function paint() {
    if (original !== themes().current) reset(original = themes().current);
  }
  function fail(problem) {
    error.textContent = problem.message;
    actions();
  }
  name.oninput = () => {
    error.textContent = '';
    actions();
  };
  action('cancel').onclick = () => reset(original);
  action('previous').onclick = () => reset(themes().previous);
  action('default').onclick = () => reset(defaults);
  action('apply').onclick = () => {
    try {
      themes().apply(draft,name.value.trim());
      paint();
    } catch (problem) {fail(problem)}
  };
  // No state: the system handles the download and the file picker.
  action('export').onclick = () => require('save-file')('theme.json',new Blob([encode(draft)],{type:'application/json'}));
  // No state: the OS file picker is outside the window.
  action('import').onclick = () => file.click();
  file.onchange = async () => {
    const selected = file.files[0],id = ++request;
    if (!selected) return;
    file.value = '';
    try {
      const text = await selected.text();
      if (request === id) reset(parse(text),true);
    } catch (problem) {if (request === id) fail(problem)}
  };
  return {id:'themes',group:'App',name:'Themes',icon:'Paint brush',box,paint,known:() => !!themes()};
};

module.exports.css = `${require('themes/old-monitor')('.theme-preview')}
.theme-preview {position:relative;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(224px,100%),1fr));gap:12px;color:var(--text);font:var(--font-body)}
.theme-preview .example {border-radius:var(--corner,8px)}
.theme-chat {position:relative}
.theme-chat .example.in-chat {padding-left:52px}
.theme-logo {position:absolute;z-index:1;left:12px;top:12px;width:28px}
.theme-swatch {width:14px;height:14px;border-radius:50%;box-shadow:0 0 0 1px var(--divider)}
.theme-plate {display:flex;align-items:center;gap:3px;height:18px;padding:0 5px;border-radius:4px;box-shadow:0 0 0 1px var(--divider)}
.theme-plate .theme-swatch {width:6px;height:6px;box-shadow:none}
.theme-terminal {margin:0;padding:12px;border-radius:var(--corner,8px);overflow:hidden;background:var(--term-bg);color:var(--term-fg);box-shadow:0 0 0 1px var(--divider);font:var(--font-code);font-variant-ligatures:none}
.settings-row .theme-accent {width:280px}
.theme-accent fieldset {width:100%}
.theme-accent legend {display:none}
.theme-actions {flex-wrap:wrap}
.theme-actions [data-theme-action=previous] {margin-right:auto}
`;
