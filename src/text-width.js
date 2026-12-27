// The width of the text in the page of a chat. The widths are in chat.css, the choice is in workspace/text-width.js.

/** chat: the column that scrolls. fit: puts the composer and the end of the chat in place after the change. */
module.exports = function createTextWidth({chat,fit}) {
  const {dataset} = document.documentElement;
  // The lines break in other places, so the text above the reader gets another height. What they read stays there.
  function reading() {
    const {top} = chat.getBoundingClientRect();
    return [...chat.querySelectorAll('.bubble,.md>*,summary')].find(block => block.getBoundingClientRect().bottom > top);
  }
  return width => {
    if ((dataset.textWidth ?? 'wide') === width) return;
    const block = chat.follow === false && reading(),before = block && block.getBoundingClientRect().top;
    dataset.textWidth = width;
    if (block) chat.scrollTop += block.getBoundingClientRect().top - before;
    fit();
  };
};
