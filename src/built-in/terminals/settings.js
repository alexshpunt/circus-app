// Settings → Terminals: the colors, the font, the size and who types.
const CHOICES = [
  ['colors','Colors',[['circus','Paper','Light, as Circus'],['dark','Dark','Warm and dark'],['ink','Ink','The dark blue of Herdr']]],
  ['font','Font',[['fira','Fira Code','As the code in the chat'],['jetbrains','JetBrains Mono','As in Herdr']]],
  ['size','Size',[[12,'12'],[13,'13'],[14,'14'],[16,'16']]],
  ['layout','Show',[['one','One terminal','The others are one press away'],['tiles','All that run','Side by side or one below the other']]],
  ['typing','Typing',[['free','At any time','Press the terminal and type'],['take','After Take over','A stray key never reaches the program']]]
];

module.exports = function createSettings({look}) {
  const box = document.createElement('div');
  box.className = 'term-settings';
  box.innerHTML = '<h2>Terminals</h2><div class="term-screen term-sample"><pre></pre></div>'
    + CHOICES.map(([key,title,options]) => `<h3>${title}</h3><div class="term-choices" role="radiogroup" aria-label="${title}">${options.map(([value,name,note]) =>
      `<button type="button" class="minibtn" role="radio" data-key="${key}" data-value="${value}" title="${note ?? name + ' pixels'}">${name}</button>`).join('')}</div>`).join('');
  const sample = box.querySelector('.term-sample');
  const color = (n, text) => `<span style="color:var(--term-color-${n})">${text}</span>`;
  sample.firstChild.innerHTML = `${color(2,'➜')}  ${color(6,'shop')} ${color(4,'git:(')}${color(1,'coupons')}${color(4,')')} npm test
 ${color(2,'✓')} src/cart/total.test.ts ${color(8,'(14 tests) 38ms')}
 ${color(1,'✗')} refuses a coupon that is over ${color(8,'6ms')}
 ${color(3,'!=')} ${color(5,'const')} price = items =&gt; items.length &gt;= 1 <i> </i>`;
  function paint() {
    const now = look.get();
    sample.dataset.colors = now.colors;
    sample.style.font = `${now.size}px/${Math.round(now.size * 1.5)}px ${look.familyOf(now)}, var(--mono, monospace)`;
    for (const node of box.querySelectorAll('[role=radio]')) node.setAttribute('aria-checked',String(now[node.dataset.key]) === node.dataset.value);
  }
  box.addEventListener('click',event => {
    const {key,value} = event.target.closest('[role=radio]')?.dataset ?? {};
    if (key) look.set({[key]:key === 'size' ? Number(value) : value});
  });
  look.watch(paint);
  return {name:'Terminals',icon:'Code block',box,paint};
};
