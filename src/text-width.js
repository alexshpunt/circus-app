// The three dots next to the button of the side panel: how wide the text of the chats is, and the rows of extensions.
// The widths are in chat.css. All chats have one width, and the window keeps it: workspace/text-width.js.
const names = {wide:'Wide Text',medium:'Medium Text',narrow:'Narrow Text'};

/**
 * chat: the column that scrolls. fit: puts the composer and the end of the chat in place after the change.
 * choose(width): tells the window what the user chose. more(): the rows of extensions, see row-menu.js. Returns the function that sets the width of this page.
 */
module.exports = function createTextWidth({chat,button,fit,choose,more}) {
  const {dataset} = document.documentElement,now = () => dataset.textWidth ?? 'wide';
  const menu = require('row-menu')({root:document.body,name:'width-menu'});
  button.innerHTML = require('more-icon');
  button.onclick = () => {
    if (menu.isOpen()) return menu.close();
    const rows = Object.entries(names).map(([width,name]) => ({name,chosen:width === now(),run:() => choose(width)})),own = more();
    menu.open(own.length ? [...own,{},...rows] : rows,box => {
      // It ends with its button, so it stays over the chat. A real web page in the side panel would cover it.
      const {right,bottom} = button.getBoundingClientRect();
      require('at-pointer')(box,{x:right - box.getBoundingClientRect().width,y:bottom});
    },button);
  };

  // The lines break in other places, so the text above the reader gets another height. What they read stays there.
  function reading() {
    const {top} = chat.getBoundingClientRect();
    return [...chat.querySelectorAll('.bubble,.md>*,summary')].find(block => block.getBoundingClientRect().bottom > top);
  }
  return width => {
    if (now() === width) return;
    const block = chat.follow === false && reading(),before = block && block.getBoundingClientRect().top;
    dataset.textWidth = width;
    if (block) chat.scrollTop += block.getBoundingClientRect().top - before;
    fit();
  };
};
