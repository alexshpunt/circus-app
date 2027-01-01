// The short lines of the extensions in the row below the message field, after the folder. Those that have no room stand behind
// the button at the end, which counts them and opens the menu.
const more = require('more-icon');
const css = `
#sessionInfo .location:has(>.extension-status:not([hidden])) {flex:1}
/* It takes only the room that the folder and the branch leave. */
#sessionInfo .extension-status:not([hidden]) {flex:1 1 0;min-width:45px;gap:0;overflow:hidden}
#sessionInfo .extension-status .separator {margin-right:3px}
.extension-status button {
  flex:none;box-sizing:border-box;height:20px;max-width:190px;padding:0 6px;border:0;border-radius:5px;background:none;color:inherit;font:inherit;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer;
}
.extension-status button:is(:hover,:focus-visible,.open) {background:var(--hover);color:var(--text)}
.extension-status button:focus-visible {outline:1px solid var(--focus,var(--accent));outline-offset:-2px}
/* As wide with three dots as with a number of two digits, so that nothing moves when the count changes. */
.extension-status .more {display:grid;place-items:center;min-width:34px}
.extension-status .more svg {display:block;width:12px;height:12px}
`;

/** place: the row that gets the lines at its end. open(anchor): opens the menu. resized(): the room changed. */
module.exports = function createStatus({place,open,resized}) {
  document.head.append(Object.assign(document.createElement('style'),{textContent:css}));
  const box = Object.assign(document.createElement('span'),{className:'extension-status',hidden:true});
  box.innerHTML = '<span class="separator" aria-hidden="true">·</span>';
  const rest = Object.assign(document.createElement('button'),{type:'button',className:'more',title:'Lines of the extensions'});
  rest.setAttribute('aria-haspopup','dialog');
  box.append(rest);
  place.append(box);
  const buttons = new Map();
  let size;
  const sizeNow = () => place.clientWidth + '/' + box.clientWidth;
  box.onclick = event => {if (event.target.closest('button')) open(rest)};
  // Also a chat that comes to the front: it had no size behind the other one.
  const watcher = new ResizeObserver(() => {
    const now = sizeNow();
    if (now === size) return;
    size = now;
    resized();
  });
  for (const element of [place,box]) watcher.observe(element);

  // The first ones that have room, in their order.
  function fit() {
    const all = [...buttons.values()];
    for (const button of all) button.hidden = false;
    size = sizeNow();
    const widths = all.map(button => button.getBoundingClientRect().width),room = box.getBoundingClientRect();
    // What the separator and the last button leave.
    let left = room.right - rest.getBoundingClientRect().right + widths.reduce((sum, width) => sum + width,0),isFull = false;
    all.forEach((button, at) => {
      left -= widths[at];
      isFull ||= left < 0;
      button.hidden = isFull;
    });
    const count = all.filter(({hidden}) => hidden).length,words = count ? '+' + count : '';
    if (rest.dataset.count === words) return;
    rest.dataset.count = words;
    if (count) rest.textContent = words;
    else rest.innerHTML = more;
    rest.setAttribute('aria-label',count ? `Lines of the extensions, ${count} more` : 'Lines of the extensions');
  }
  return {
    /** The button that opens the menu gets the focus. */
    focus:() => rest.focus(),
    /** lines: those that the user wants to see. hasAny: there is something to choose in the menu. */
    paint(lines, hasAny) {
      box.hidden = !hasAny;
      const ids = new Set(lines.map(({id}) => id));
      for (const [id,button] of buttons) if (!ids.has(id)) {
        button.remove();
        buttons.delete(id);
      }
      lines.forEach(({id,name,text}, at) => {
        let button = buttons.get(id);
        if (!button) buttons.set(id,button = Object.assign(document.createElement('button'),{type:'button'}));
        // The separator is the first child.
        if (box.children[at + 1] !== button) box.insertBefore(button,box.children[at + 1]);
        if (button.textContent === text) return;
        button.textContent = text;
        button.title = name + ': ' + text;
      });
      if (hasAny) fit();
    }
  };
};
