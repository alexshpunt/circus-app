// Settings → Terminals: the font, the size, the space between the letters and rows, and who types. The colors belong to the page Themes.
const installed = require('./installed');
const {sizes:{min:MIN,max:MAX},lines:LINES,letters:LETTERS} = require('./stored-look');

const FOOT = action => `<footer class="term-foot"><span>shop · 12s</span>${action}</footer>`;
const TYPING = [
  {value:'free',name:'At any time',html:FOOT('')},
  {value:'take',name:'After Take over',html:FOOT('<button class="minibtn">Take over</button>')}
];

module.exports = function createSettings({look,kit}) {
  const {esc,pickValue} = kit,box = document.createElement('div');
  const color = (n, text) => `<span style="color:var(--term-color-${n})">${text}</span>`;
  const sample = `<div class="term-screen term-sample"><pre>${color(2,'➜')} ${color(6,'shop')} ${color(4,'git:(')}${color(1,'main')}${color(4,')')} npm test
${color(2,'✓')} total.test.ts ${color(8,'38ms')}
${color(1,'✗')} refuses a coupon ${color(8,'6ms')}
${color(3,'16')} ${color(5,'const')} price = 0 <i> </i></pre></div>`;
  box.innerHTML = `<h2>Terminals</h2><p>The text of the terminals and who types in them. Their colors are in Themes.</p>
    <h3>Text</h3><div class="settings-card"><div class="settings-block">${sample}</div>
    <div class="settings-row"><span>Font</span><div><button type="button" class="minibtn settings-pick" data-pick="font" title="Choose font" aria-haspopup="listbox" aria-label="Font"></button></div></div>
    <div class="settings-row"><span>Size</span><div class="term-size"></div></div>
    <div class="settings-row"><span>Line height</span><div data-place="line"></div></div>
    <div class="settings-row"><span>Letter width</span><div data-place="letter"></div></div></div>
    <h3>Typing</h3><div class="settings-card"><div class="settings-block"><div data-place="typing"></div></div></div><p class="settings-foot">After <b>Take over</b>, a stray key never reaches the program.</p>`;
  const find = query => box.querySelector(query),button = find('[data-pick=font]');

  const typing = kit.examples({label:'You can type in the terminal of an agent',place:'chat',options:TYPING,choose:value => look.set({typing:value})});
  find('[data-place=typing]').replaceWith(typing.box);

  const size = kit.numberField({label:'Size of the text',min:MIN,max:MAX,unit:'px',change:value => look.set({size:value})});
  const line = kit.numberField({label:'Line height',...LINES,unit:'%',change:value => look.set({line:value})});
  const letter = kit.numberField({label:'Letter width',...LETTERS,unit:'%',change:value => look.set({letter:value})});
  find('[data-place=line]').append(line.box);
  find('[data-place=letter]').append(letter.box);
  const back = Object.assign(document.createElement('button'),{type:'button',className:'icon-button',title:'Take the size of the chat again',innerHTML:kit.textIcon('undo')});
  back.setAttribute('aria-label',back.title);
  const same = Object.assign(document.createElement('small'),{textContent:'As in the chat'});
  back.addEventListener('click',() => {
    look.set({size:'chat'});
    size.box.querySelector('input').focus();
  });
  find('.term-size').append(size.box,back,same);

  // With a low line the letters of another font do not move the baseline of the row.
  const inFont = name => `<span style="line-height:1;font-family:${esc(look.fontOf({...look.get(),font:name}).family)}">${esc(name)}</span>`;
  const AS_CHAT = '<span>As in the chat</span><small>Fira Code</small>';
  function fontNames() {
    const {font} = look.get();
    return [...new Set([look.builtIn,...installed.all(),...font === 'chat' ? [] : [font]])].sort((a,b) => a.localeCompare(b));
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
      open();
    } else kit.toast('The browser did not give the list of the fonts.');
  }
  function open() {
    kit.menu({anchor:button,fit:true,...fontMenu(),onPick(item) {
      if (item.run) item.run();
      else look.set(item.change);
    }});
  }
  button.addEventListener('click',open);
  button.addEventListener('keydown',event => {
    if (!['ArrowDown','ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    open();
  });

  function paint() {
    const now = look.get(),{family,size:letters,row,space} = look.fontOf(now);
    button.innerHTML = pickValue(now.font === 'chat' ? AS_CHAT : inFont(now.font),[AS_CHAT,...fontNames().map(inFont)]);
    typing.show(now.typing);
    box.style.setProperty('--term-sample-font',`${letters}/${row} ${family}`);
    box.style.setProperty('--term-letter-space',space);
    line.show(now.line);
    letter.show(now.letter);
    size.show(now.size === 'chat' ? parseFloat(getComputedStyle(find('.term-sample pre')).fontSize) || 11.5 : now.size);
    back.hidden = now.size === 'chat';
    same.hidden = !back.hidden;
  }
  look.watch(paint);
  look.ready().then(paint);
  installed.readIfPermitted().then(paint);
  return {name:'Terminals',icon:'Code block',box,paint};
};
