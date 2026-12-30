// The blocks of the extensions above the message field, each in a row of its own. It is open, as in a terminal, and a cross
// hides it. A row that the user closed shows its first line, and stays closed when the extension takes its lines away and
// brings others.
const {createFieldRow} = require('field-row');
const css = `
.extension-widget .field-row-content {font:12px/18px var(--mono);white-space:pre-wrap;color:var(--ink-secondary)}
.extension-widget .field-row-end .icon-button {--plate-x:0px;--plate-y:0px}
`;

/** place: the element for the rows. icon, cross: the HTML of the icons. hide(line): the user pressed the cross. */
module.exports = function createWidgets({place,icon,cross,hide}) {
  document.head.append(Object.assign(document.createElement('style'),{textContent:css}));
  const rows = new Map(),closed = new Set();

  function createRow(line) {
    const row = createFieldRow(),{element,content,end} = row;
    let text;
    element.classList.add('extension-widget');
    element.open = !closed.has(line.id);
    const button = Object.assign(document.createElement('button'),{type:'button',className:'icon-button',title:'Hide the lines of this extension',innerHTML:cross});
    button.setAttribute('aria-label',button.title);
    button.onclick = event => {
      // It stands in the row that opens.
      event.preventDefault();
      hide(line);
    };
    end.append(button);
    const show = () => row.show({icon,name:line.name,note:element.open ? '' : text.trim().split('\n')[0]});
    element.addEventListener('toggle',() => {
      closed[element.open ? 'delete' : 'add'](line.id);
      show();
    });
    return {element,write(next) {
      if (next === text) return;
      text = next;
      content.textContent = text;
      show();
    }};
  }
  return {
    /** lines: those that the user wants to see. */
    paint(lines) {
      const ids = new Set(lines.map(({id}) => id));
      for (const [id,{element}] of rows) if (!ids.has(id)) {
        element.remove();
        rows.delete(id);
      }
      lines.forEach((line, at) => {
        if (!rows.has(line.id)) rows.set(line.id,createRow(line));
        const {element,write} = rows.get(line.id);
        if (place.children[at] !== element) place.insertBefore(element,place.children[at] ?? null);
        write(line.text);
      });
    }
  };
};
