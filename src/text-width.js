// How wide the text of the chats is: a section in the settings of a chat.
// The widths are in chat.css. All chats have the same two: one for a chat alone and one for a chat with its side panel open.
// A small side panel leaves the text as it is in a chat alone. The window keeps them: workspace/text-width.js.
const NAMES = {wide:'Wide',medium:'Medium',narrow:'Narrow'};

/**
 * chat: the column that scrolls. fit: puts the side panel, the composer and the end of the chat in place after the change.
 * choose(place, width): tells the window what the user chose. resetPanel(): forgets the width that the user gave the side
 * panel of this chat, and `fit` draws it. Returns {section, set(widths), besidePanel(state, change),
 * column()}: the section for chat-options.js, the function that sets the widths of this page, the one that brings the side
 * panel to `closed`, `small` or `open` with `change`, and the width that the chat needs for its text.
 */
module.exports = function createTextWidth({chat,fit,resetPanel,choose}) {
  const {dataset} = document.documentElement,box = document.createElement('div');
  let widths = {alone:'wide',beside:'narrow'},place = 'alone',panel = 'closed',scrollbar = 0;
  const now = () => widths[place];
  box.className = 'button-plate';
  box.innerHTML = Object.entries(NAMES).map(([width,name]) => `<button type="button" data-width="${width}" title="${name} text">${name}</button>`).join('');
  const paint = () => {for (const button of box.children) button.setAttribute('aria-pressed',button.dataset.width === now())};
  box.onclick = ({target}) => {
    const {width} = target.closest('button')?.dataset ?? {};
    if (!width) return;
    if (place === 'alone') return choose(place,width);
    // The last choice counts: it replaces a width that the user dragged, also when the text already has this width.
    keepPlace(() => {
      resetPanel();
      choose(place,width);
    });
  };

  // The lines break in other places, so the text above the reader gets another height. What they read stays there.
  function reading() {
    const {top} = chat.getBoundingClientRect();
    return [...chat.querySelectorAll('.bubble,.md>*,summary')].find(block => block.getBoundingClientRect().bottom > top);
  }
  function keepPlace(change) {
    const block = chat.follow === false && reading(),before = block && block.getBoundingClientRect().top;
    change();
    dataset.textWidth = now();
    fit();
    if (block) chat.scrollTop += block.getBoundingClientRect().top - before;
    paint();
  }
  function set(next) {
    if (next.alone === widths.alone && next.beside === widths.beside) return;
    keepPlace(() => {widths = next});
  }
  function besidePanel(state,change) {
    if (state === panel) return change();
    keepPlace(() => {
      panel = state;
      place = state === 'open' ? 'beside' : 'alone';
      dataset.textWidth = now();
      change();
    });
  }
  function column() {
    const style = getComputedStyle(chat),px = name => parseFloat(style.getPropertyValue(name));
    const insets = 2*(px('--turn-inset') + px('--chat-inset'));
    // The scrollbar has its own room. A chat without room, such as right after the window got smaller, does not show it.
    if (chat.clientWidth > insets) scrollbar = chat.offsetWidth - chat.clientWidth;
    return px('--line') + insets + scrollbar;
  }
  const scope = () => `all chats, side panel ${panel}`;
  return {section:{title:'Text width',scope,box,paint},set,besidePanel,column};
};
