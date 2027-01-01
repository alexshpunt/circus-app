// Settings → Terminals: the themes, the font, the size and who types.
const themes = require('./colors');
const installed = require('./installed');
const {sizes:{min:MIN,max:MAX}} = require('./stored-look');

const SIDES = {light:'Light',dark:'Dark'};
const FOOT = action => `<footer class="term-foot"><span>shop · 12s</span>${action}</footer>`;
const TYPING = [
  {value:'free',name:'At any time',html:FOOT('')},
  {value:'take',name:'After Take over',html:FOOT('<button class="minibtn">Take over</button>')}
];

module.exports = function createSettings({look,kit}) {
  const {esc,pickValue} = kit,box = document.createElement('div');
  const color = (n, text) => `<span style="color:var(--term-color-${n})">${text}</span>`;
  const pick = (name, label) => `<button type="button" class="minibtn settings-pick" data-pick="${name}" aria-haspopup="listbox" aria-label="${label}"></button>`;
  const row = (label, control) => `<div class="settings-row"><span>${label}</span><div>${control}</div></div>`;
  const swatch = id => `<span class="term-screen term-swatch" data-light="${id}" data-dark="${id}">${[1,3,2,6,4,5].map(n => `<i style="background:var(--term-color-${n})"></i>`).join('')}</span>`;
  const side = id => `<div class="term-side"><div><span>${SIDES[id]} theme</span><small data-now="${id}">In use now</small></div>
    <div class="term-screen term-sample" data-sample="${id}"><pre>${color(2,'➜')} ${color(6,'shop')} ${color(4,'git:(')}${color(1,'main')}${color(4,')')} npm test
${color(2,'✓')} total.test.ts ${color(8,'38ms')}
${color(1,'✗')} refuses a coupon ${color(8,'6ms')}
${color(3,'16')} ${color(5,'const')} price = 0 <i> </i></pre></div>${pick(id,SIDES[id] + ' theme')}</div>`;
  box.innerHTML = `<h2>Terminals</h2><p>The look of the terminals and who types in them.</p><h3>Theme</h3>
    <div class="settings-card"><label class="settings-switch"><input type="checkbox" data-follow>Follow the theme of Circus</label>
    ${row('Theme in use',pick('always','Theme in use'))}
    <div class="settings-block"><div class="term-pair">${side('light')}${side('dark')}</div></div></div>
    <h3>Text</h3><div class="settings-card">${row('Font',pick('font','Font'))}
    <div class="settings-row"><span>Size</span><div class="term-size"></div></div></div>
    <h3>Typing</h3><div class="settings-card"><div class="settings-block"><div data-place="typing"></div></div></div><p class="settings-foot">After <b>Take over</b>, a stray key never reaches the program.</p>`;
  const find = query => box.querySelector(query),button = name => find(`[data-pick=${name}]`);
  const follow = find('[data-follow]');

  const typing = kit.examples({label:'You can type in the terminal of an agent',place:'chat',options:TYPING,choose:value => look.set({typing:value})});
  find('[data-place=typing]').replaceWith(typing.box);

  const size = kit.numberField({label:'Size of the text',min:MIN,max:MAX,unit:'px',change:value => look.set({size:value})});
  const back = Object.assign(document.createElement('button'),{type:'button',className:'icon-button',title:'Take the size of the chat again',innerHTML:kit.textIcon('undo')});
  back.setAttribute('aria-label',back.title);
  const same = Object.assign(document.createElement('small'),{textContent:'As in the chat'});
  back.addEventListener('click',() => {
    look.set({size:'chat'});
    find('.number-field input').focus();
  });
  find('.term-size').append(size.box,back,same);

  const nameOf = id => [...themes.light,...themes.dark].find(([own]) => own === id)[1];
  // With a low line the letters of another font do not move the baseline of the row.
  const inFont = name => `<span style="line-height:1;font-family:${esc(look.fontOf({font:name,size:'chat'}).family)}">${esc(name)}</span>`;
  const AS_CHAT = '<span>As in the chat</span><small>Fira Code</small>';
  // The samples give the buttons of the themes their width. The others are as wide as their longest value.
  const show = (name, html, values = []) => { button(name).innerHTML = pickValue(html,values); };
  function fontNames() {
    const {font} = look.get();
    return [...new Set([look.builtIn,...installed.all(),...font === 'chat' ? [] : [font]])].sort((a,b) => a.localeCompare(b));
  }

  // Each menu: its rows, and what the chosen row changes.
  const menus = {
    always:() => ({items:Object.entries(SIDES).map(([id,name]) => ({name,current:look.get().always === id,change:{always:id}}))}),
    light:() => themeMenu('light'),
    dark:() => themeMenu('dark'),
    font:fontMenu
  };
  function themeMenu(name) {
    return {filter:true,placeholder:'Find a theme…',
      items:themes[name].map(([id,label]) => ({name:label,lead:swatch(id),current:look.get()[name] === id,change:{[name]:id}}))};
  }
  function fontMenu() {
    const {font} = look.get();
    const row = name => ({name,html:inFont(name),current:font === name,change:{font:name}});
    const more = {name:'Show all fonts of this computer…',run:showAllFonts};
    return {filter:true,placeholder:'Find a font…',
      items:[{name:'As in the chat',key:'Fira Code',current:font === 'chat',change:{font:'chat'}},{sep:true},...fontNames().map(row),
        ...installed.hasMore() ? [{sep:true},more] : []],
      // A name that is not in the list.
      none(name) {
        if (!installed.isInstalled(name)) return installed.hasMore() ? [{name:`"${name}" is not in this list`,off:true},more] : [];
        return [installed.isMono(name) ? row(name) : {name,desc:'Its letters differ in width, so it does not fit a terminal',off:true}];
      }};
  }
  async function showAllFonts() {
    if (await installed.readAll()) {
      paint();
      open('font');
    } else kit.toast('The browser did not give the list of the fonts.');
  }
  function open(name) {
    const anchor = button(name);
    kit.menu({anchor,...name in SIDES ? {width:anchor.offsetWidth} : {fit:true},...menus[name](),onPick(item) {
      if (item.run) item.run();
      else look.set(item.change);
    }});
  }
  box.addEventListener('click',({target}) => {
    const {pick:name} = target.closest('[data-pick]')?.dataset ?? {};
    if (name) open(name);
  });
  box.addEventListener('keydown',event => {
    const {pick:name} = event.target.dataset;
    if (!name || !['ArrowDown','ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    open(name);
  });
  follow.addEventListener('change',() => {
    // Without Circus the terminals keep the theme that they have.
    look.set({always:look.sideOf(look.get()),follows:follow.checked});
  });

  function paint() {
    const now = look.get(),{family,size:letters,row:line} = look.fontOf(now),used = look.sideOf(now);
    follow.checked = now.follows;
    show('always',SIDES[used],Object.values(SIDES));
    button('always').disabled = now.follows;
    button('always').title = now.follows ? 'Circus decides this while the terminals follow its theme' : 'Theme in use';
    for (const id of Object.keys(SIDES)) {
      Object.assign(find(`[data-sample=${id}]`).dataset,{light:now[id],dark:now[id]});
      find(`[data-now=${id}]`).hidden = id !== used;
      show(id,`${swatch(now[id])}<span>${esc(nameOf(now[id]))}</span>`);
    }
    show('font',now.font === 'chat' ? AS_CHAT : inFont(now.font),[AS_CHAT,...fontNames().map(inFont)]);
    typing.show(now.typing);
    box.style.setProperty('--term-sample-font',`${letters}/${line} ${family}`);
    size.show(now.size === 'chat' ? parseFloat(getComputedStyle(find('.term-sample pre')).fontSize) || 11.5 : now.size);
    back.hidden = now.size === 'chat';
    same.hidden = !back.hidden;
  }
  look.watch(paint);
  look.ready().then(paint);
  installed.readIfPermitted().then(paint);
  return {name:'Terminals',icon:'Code block',box,paint};
};
