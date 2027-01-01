// Keep a block at the same height when its lines wrap again. A visible comment takes priority.
module.exports = function readingPlace(chat,column = chat,preferred) {
  const {top,bottom} = column.getBoundingClientRect();
  const visible = node => {
    const box = node.getBoundingClientRect();
    return box.bottom > top && box.top < bottom && box.height;
  };
  function firstVisible() {
    // During a scroll, only inspect the content of turns that intersect the viewport.
    let fallback;
    for (const row of chat.children) {
      if ((row.slot === 'latest') !== (chat !== column) || !visible(row)) continue;
      for (const block of row.querySelectorAll('.bubble,.md>*,summary')) if (visible(block)) return block;
      // The tail of a turn can still be on screen when all its text has gone above the viewport.
      fallback ??= row;
    }
    return fallback;
  }
  const block = preferred && visible(preferred) ? preferred : firstVisible();
  const offset = block && block.getBoundingClientRect().top - top;
  const scroll = column.scrollTop;
  return (view = column) => {
    if (!block?.isConnected) view.scrollTop = scroll;
    else {
      const delta = block.getBoundingClientRect().top - view.getBoundingClientRect().top - offset;
      view.scrollTop += delta / (Number(getComputedStyle(document.body).zoom) || 1);
    }
  };
};
