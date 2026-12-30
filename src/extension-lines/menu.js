// The menu with all lines of the extensions: a checkbox shows or hides each one, and its text goes on while the menu is open.
// It is a view for Pop in kit.js.
const css = require('check-rows')+`
.pop.extension-lines.show {display:flex;flex-direction:column}
.pop.extension-lines :is(h2,p) {flex:none;margin:4px 8px;font:12px/18px 'Segoe UI',system-ui,sans-serif;color:var(--muted)}
.pop.extension-lines h2 {font-weight:600}
.pop.extension-lines .check-rows {flex:0 1 auto;min-height:0;overflow:auto}
.pop.extension-lines .check-rows span {flex:1;min-width:0}
.pop.extension-lines :is(b,small) {display:block;font-weight:400;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
`;

/** list(): the lines now. isHidden(line), hide(line, isHidden): what the user chose. */
module.exports = function createLinesMenu({pop,list,isHidden,hide}) {
  document.head.append(Object.assign(document.createElement('style'),{textContent:css}));
  const rows = new Map();
  let box;

  function rowOf(line) {
    const row = document.createElement('label'),input = Object.assign(document.createElement('input'),{type:'checkbox'});
    const words = document.createElement('span'),name = document.createElement('b'),text = document.createElement('small');
    name.textContent = line.name;
    words.append(name,text);
    row.append(input,words);
    input.onchange = () => hide(line,!input.checked);
    return {row,input,text};
  }
  function paint() {
    const lines = list(),isOther = lines.length !== rows.size || lines.some(({id}) => !rows.has(id));
    if (isOther) {
      const ids = new Set(lines.map(({id}) => id));
      for (const [id,{row}] of rows) if (!ids.has(id)) {
        row.remove();
        rows.delete(id);
      }
      lines.forEach((line, at) => {
        if (!rows.has(line.id)) rows.set(line.id,rowOf(line));
        const {row} = rows.get(line.id);
        if (box.children[at] !== row) box.insertBefore(row,box.children[at] ?? null);
      });
    }
    for (const line of lines) {
      const {row,input,text} = rows.get(line.id),words = line.text.replace(/\s+/g,' ');
      input.checked = !isHidden(line);
      if (text.textContent === words) continue;
      text.textContent = words;
      row.title = line.name + ': ' + line.text;
    }
    return isOther;
  }
  const view = {
    className:'extension-lines',width:320,
    mount(root) {
      root.innerHTML = '<h2>Lines of the extensions</h2><div class="check-rows" role="group" aria-label="Lines of the extensions"></div><p>What you hide stays hidden in all chats.</p>';
      box = root.querySelector('.check-rows');
      rows.clear();
      paint();
    },
    focus:() => box.querySelector('input')?.focus({preventScroll:true}),
    key({key}) {
      const step = {ArrowDown:1,ArrowUp:-1}[key];
      if (!step) return false;
      const inputs = [...box.querySelectorAll('input')];
      inputs[Math.max(0,Math.min(inputs.length - 1,inputs.indexOf(document.activeElement) + step))]?.focus();
      return true;
    }
  };
  const isOpen = () => pop.isOpen() && pop.view === view;
  return {
    toggle(anchor) {
      if (isOpen()) pop.close();
      else pop.open({anchor,view});
    },
    /** The lines changed. */
    look() {
      if (!isOpen()) return;
      if (!list().length) pop.close();
      else if (paint()) pop.position();
    }
  };
};
