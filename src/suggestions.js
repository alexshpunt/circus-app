// What the user can write next, as the agent suggests it: a row of buttons above the message field.
const LINK = /\[((?:\\.|[^\]\\])*)\]\((?:<[^>]*>|[^)]*)\)/g;
const toLine = text => text.replace(LINK,(link, words) => words.replace(/\\(.)/g,'$1')).replace(/\s+/g,' ').trim();

/** choose(text): the user pressed this one. Returns {element, paint(texts)}. The element is hidden without texts. */
function create({choose}) {
  const element = document.createElement('div');
  element.className = 'suggestions';
  element.setAttribute('role','group');
  element.setAttribute('aria-label','Suggestions of the agent');
  element.hidden = true;
  let shown = '[]';

  function createButton(text) {
    const button = document.createElement('button');
    Object.assign(button,{type:'button',className:'minibtn',textContent:toLine(text),title:`Put into the message field: ${toLine(text)}`,onclick:() => choose(text)});
    return button;
  }
  return {element,
    // The chat draws often. The buttons stay as long as nothing changes, so that they keep the focus.
    paint(texts) {
      const key = JSON.stringify(texts);
      if (key === shown) return;
      shown = key;
      element.hidden = !texts.length;
      element.replaceChildren(...texts.map(createButton));
    }};
}

module.exports = {create,css:`
.suggestions:not([hidden]) {
  display:flex;flex-wrap:wrap;gap:6px;max-height:min(132px,30vh);margin:-2px 0 6px -2px;padding:2px;
  overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;
}
.suggestions .minibtn {max-width:100%;overflow:hidden;text-overflow:ellipsis;color:var(--text)}
.suggestions .minibtn:focus-visible {outline:2px solid var(--focus,var(--accent));outline-offset:-1px}
`};
