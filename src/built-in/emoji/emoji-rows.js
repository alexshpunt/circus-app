// The rows of emoji in a list that scrolls. The browser needs up to 0.3 seconds to lay out all 1,600 emoji, so only the
// rows near the visible part have theirs. The others are empty blocks of the same height.
const COLUMNS = 9,ROWS = 4;

/** scroller: the element that scrolls. tile(one): the HTML of an emoji. */
module.exports = function createRows({scroller,tile}) {
  // {block: its emoji}, for the blocks without tiles.
  const waiting = new Map();

  function fill(block) {
    const emoji = waiting.get(block);
    if (!emoji) return;
    waiting.delete(block);
    block.innerHTML = emoji.map(tile).join('');
  }
  const tilesOf = block => {
    if (block) fill(block);
    return [...block?.children ?? []];
  };
  return {
    /** The blocks for these emoji. They are empty until fillVisible(). */
    blocks:emoji => Array.from({length:Math.ceil(emoji.length / (COLUMNS * ROWS))},(_,index) => {
      const block = document.createElement('div'),own = emoji.slice(index * COLUMNS * ROWS,(index + 1) * COLUMNS * ROWS);
      block.className = 'look-choices';
      block.style.setProperty('--rows',Math.ceil(own.length / COLUMNS));
      waiting.set(block,own);
      return block;
    }),
    /** Fills what is in sight or at most half a page away from it. */
    fillVisible() {
      const {top,height} = scroller.getBoundingClientRect(),near = height / 2;
      const seen = [...waiting.keys()].filter(block => {
        const box = block.getBoundingClientRect();
        return block.isConnected && box.bottom > top - near && box.top < top + height + near;
      });
      seen.forEach(fill);
    },
    /** Forgets the blocks that are gone from the list. */
    clean() {
      for (const block of waiting.keys()) if (!block.isConnected) waiting.delete(block);
    },
    /** The next tile for an arrow key. Up from the first row leaves the list. */
    next(tile, key) {
      const blocks = [...scroller.querySelectorAll('.look-choices')],block = tile.parentElement;
      const row = [...block.children],at = row.indexOf(tile),beside = step => tilesOf(blocks[blocks.indexOf(block) + step]);
      if (key === 'ArrowLeft') return row[at - 1] ?? beside(-1).at(-1);
      if (key === 'ArrowRight') return row[at + 1] ?? beside(1)[0];
      const step = key === 'ArrowDown' ? 1 : -1,inside = row[at + step * COLUMNS];
      if (inside) return inside;
      // The last row of a group can be short.
      if (step > 0 && Math.floor(at / COLUMNS) < Math.floor((row.length - 1) / COLUMNS)) return row.at(-1);
      const other = beside(step);
      if (!other.length) return;
      const start = step > 0 ? 0 : Math.floor((other.length - 1) / COLUMNS) * COLUMNS;
      return other[Math.min(start + at % COLUMNS,other.length - 1)];
    }
  };
};
