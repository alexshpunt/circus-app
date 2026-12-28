// Settings → Terminals: the colors, the font, the size and who types.
const {light,dark} = require('./colors');
const installed = require('./installed');

const SIZES = ['chat',12,13,14,15,16,18];
const TYPING = [['free','At any time','Press the terminal and type'],['take','After Take over','A stray key never reaches the program']];

module.exports = function createSettings({look,esc}) {
  const box = document.createElement('div');
  box.className = 'term-settings';
  const color = (n, text) => `<span style="color:var(--term-color-${n})">${text}</span>`;
  const chip = (key, value, name, title = name) => `<button type="button" class="minibtn" role="radio" data-key="${key}" data-value="${esc(value)}" title="${esc(title)}">${esc(name)}</button>`;
  const group = (title, content) => `<h3>${title}</h3><div class="term-choices" role="radiogroup" aria-label="${title}">${content}</div>`;
  const theme = ([id,name]) => `<button type="button" class="term-theme" role="radio" data-key="colors" data-value="${id}" aria-label="${name}" title="${id === 'circus' ? 'Light and dark together with Circus' : name}">
    <span class="term-screen" data-colors="${id}"><span>${color(2,'➜')} ${color(6,'shop')} ${color(1,'main')}</span><span>${[1,3,2,6,4,5].map(n => color(n,'●')).join(' ')}</span></span><span>${name}</span></button>`;
  box.innerHTML = `<h2>Terminals</h2><div class="term-screen term-sample"><pre>${color(2,'➜')}  ${color(6,'shop')} ${color(4,'git:(')}${color(1,'coupons')}${color(4,')')} npm test
 ${color(2,'✓')} src/cart/total.test.ts ${color(8,'(14 tests) 38ms')}
 ${color(1,'✗')} refuses a coupon that is over ${color(8,'6ms')}
 ${color(3,'!=')} ${color(5,'const')} price = items =&gt; items.length &gt;= 1 <i> </i></pre></div>
    <h3>Theme</h3><div class="term-themes" role="radiogroup" aria-label="Theme">${[['circus','As Circus'],...light,...dark].map(theme).join('')}</div>
    <h3>Font</h3><div class="term-choices" role="radiogroup" aria-label="Font" data-fonts></div>
    <label class="term-font"><span>Another font of this computer</span><input type="text" placeholder="Name of the font" spellcheck="false"></label><p role="status"></p>
    ${group('Size',SIZES.map(size => size === 'chat' ? chip('size',size,'As in the chat','The size of the code in the chat') : chip('size',size,String(size),size + ' pixels')).join(''))}
    ${group('Typing',TYPING.map(([value,name,title]) => chip('typing',value,name,title)).join(''))}`;
  const sample = box.querySelector('.term-sample'),fonts = box.querySelector('[data-fonts]'),field = box.querySelector('input'),note = box.querySelector('[role=status]');
  let shown;

  function drawFonts({font}) {
    const names = ['JetBrains Mono',...installed.known()];
    if (font !== 'chat' && !names.includes(font)) names.push(font);
    if (names.join() === shown) return;
    shown = names.join();
    fonts.innerHTML = chip('font','chat','As in the chat','The font of the code in the chat') + names.map(name => chip('font',name,name)).join('');
  }
  function paint() {
    const now = look.get(),{family,size,row} = look.fontOf(now);
    drawFonts(now);
    sample.dataset.colors = now.colors;
    box.style.setProperty('--term-sample-font',`${size}/${row} ${family}`);
    for (const node of box.querySelectorAll('[role=radio]')) node.setAttribute('aria-checked',String(now[node.dataset.key]) === node.dataset.value);
  }
  box.addEventListener('click',event => {
    const {key,value} = event.target.closest('[role=radio]')?.dataset ?? {};
    if (key) look.set({[key]:key === 'size' && value !== 'chat' ? Number(value) : value});
  });
  field.addEventListener('change',() => {
    const name = field.value.trim();
    note.textContent = '';
    if (!name) return;
    if (!installed.isInstalled(name)) return void (note.textContent = `This computer has no font "${name}".`);
    if (!installed.isMono(name)) return void (note.textContent = `The letters of "${name}" have different widths. A terminal needs a font with equal ones.`);
    field.value = '';
    look.set({font:name});
  });
  look.watch(paint);
  look.ready().then(paint);
  return {name:'Terminals',icon:'Code block',box,paint};
};
