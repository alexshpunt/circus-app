// The older turns of a long conversation. They load before the reader comes to the start of what is
// there, and go in front of it. What the reader sees stays in its place.
const LEAD_SCREENS = 2;

const isNearStart = column => column.clientHeight > 0 && column.scrollTop < LEAD_SCREENS*column.clientHeight;
const emptyRow = () => document.createElement('div');

// History has the bar of its filter over the rows.
const rowsIn = column => [...column.children].filter(row => !row.matches('.review-bar'));

/**
 * load: asks for the next older part, if there is one. fillsHistory(): History shows only some steps, so it can need older parts
 * before the chat does.
 */
module.exports = function createOlderTurns({chat,history,load,fillsHistory}) {
  const columns = [chat,history];
  for (const column of columns) {
    column.addEventListener('scroll',() => {
      if (column.follow === false && isNearStart(column)) load();
    },{passive:true});
    // A short column has nothing to scroll.
    column.addEventListener('wheel',({deltaY}) => {
      if (deltaY < 0 && isNearStart(column)) load();
    },{passive:true});
  }
  // The end of the row at the top of the view keeps its place. Its start can change, because the first
  // turn of a chat has another space above it.
  const endOf = ({offsetTop,offsetHeight}) => offsetTop + offsetHeight;
  function placeOf(column) {
    const row = rowsIn(column).find(row => endOf(row) > column.scrollTop);
    return {column,row,rest:row && endOf(row) - column.scrollTop};
  }

  return {
    show(turns, render) {
      const rows = [...chat.children],known = rows.findIndex(({turn}) => turns.includes(turn));
      if (known < 0) return;
      const count = turns.indexOf(rows[known].turn) - known;
      if (count < 1) return;
      const places = columns.map(placeOf);
      for (const column of columns) rowsIn(column)[0].before(...Array.from({length:count},emptyRow));
      render();
      for (const {column,row,rest} of places) {
        if (row && column.follow === false) column.scrollTop = endOf(row) - rest;
      }
    },
    // The end of a conversation can be too short to scroll.
    fill() {
      if (isNearStart(chat) || fillsHistory() && isNearStart(history)) load();
    }
  };
};
