// How wide the text of the chats is: a section in the settings of a chat.
// The widths are in chat.css. All chats have one width, and the window keeps it: workspace/text-width.js.
const NAMES = {wide:'Wide',medium:'Medium',narrow:'Narrow'};

/**
 * chat: the column that scrolls. fit: puts the composer and the end of the chat in place after the change.
 * choose(width): tells the window what the user chose. Returns {section, set(width)}: the section for chat-options.js,
 * and the function that sets the width of this page.
 */
module.exports = function createTextWidth({chat,fit,choose}) {
  const {dataset} = document.documentElement,now = () => dataset.textWidth ?? 'wide',box = document.createElement('div');
  box.className = 'button-plate';
  box.innerHTML = Object.entries(NAMES).map(([width,name]) => `<button type="button" data-width="${width}" title="${name} text">${name}</button>`).join('');
  const paint = () => {for (const button of box.children) button.setAttribute('aria-pressed',button.dataset.width === now())};
  box.onclick = ({target}) => {
    const {width} = target.closest('button')?.dataset ?? {};
    if (width) choose(width);
  };

  // The lines break in other places, so the text above the reader gets another height. What they read stays there.
  function reading() {
    const {top} = chat.getBoundingClientRect();
    return [...chat.querySelectorAll('.bubble,.md>*,summary')].find(block => block.getBoundingClientRect().bottom > top);
  }
  function set(width) {
    if (now() === width) return;
    const block = chat.follow === false && reading(),before = block && block.getBoundingClientRect().top;
    dataset.textWidth = width;
    if (block) chat.scrollTop += block.getBoundingClientRect().top - before;
    fit();
    paint();
  }
  return {section:{title:'Text width',scope:'all chats',box,paint},set};
};
