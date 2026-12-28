// Finds the place of a comment again: after a restart, and after the agent changed the file.
// The place counts only if its text is still the same. A comment without its text stays in the list with its quote.
const {noteInPage} = require('annotations/places');
const plain = text => text.replace(/\s/g,'');

/** Where the page says `quote`. Nothing if it says it twice: a wrong place is worse than none. */
function rangeOf(page,quote) {
  const wanted = plain(quote),walk = document.createTreeWalker(page,NodeFilter.SHOW_TEXT),nodes = [],starts = [];
  let all = '';
  while (walk.nextNode()) {
    nodes.push(walk.currentNode);
    starts.push(all.length);
    all += plain(walk.currentNode.data);
  }
  const at = wanted ? all.indexOf(wanted) : -1;
  if (at < 0 || all.indexOf(wanted,at + 1) >= 0) return null;
  // The place in the node that has this letter, with its spaces.
  function spot(letter) {
    const index = starts.findLastIndex(start => start <= letter),{data} = nodes[index];
    let left = letter - starts[index],offset = 0;
    while (/\s/.test(data[offset]) || left-- > 0) offset++;
    return [nodes[index],offset];
  }
  const range = new Range(),[last,offset] = spot(at + wanted.length - 1);
  range.setStart(...spot(at));
  range.setEnd(last,offset + 1);
  return range;
}

/** A comment on the text or on an element of a page. */
function inPage(entry,mark) {
  const note = noteInPage(entry,mark),{page} = entry,says = element => plain(element.dataset.quote ?? element.innerText) === plain(mark.quote);
  if (mark.anchor.start) {
    if (note.range) return note;
    note.range = rangeOf(page,mark.quote);
    if (note.range) note.target = note.range.startContainer.parentElement;
    else note.lost = true;
    return note;
  }
  if (note.target !== page && says(note.target)) return note;
  const same = [...page.querySelectorAll('*')].filter(says),only = same.filter(element => !same.some(other => other !== element && element.contains(other)));
  if (only.length === 1) [note.target] = only;
  else note.lost = true;
  return note;
}

/** A comment on lines or words of a text. `rows` are the lines of the file now. */
function inRows(rows,{anchor,code = '',quote}) {
  const lines = code.split('\n'),[first] = anchor.rows;
  const nearest = places => places.sort((a,b) => Math.abs(a - first) - Math.abs(b - first))[0];
  const starts = rows.map((row,index) => index).filter(index => lines.every((line,n) => rows[index + n]?.text === line));
  const at = nearest(starts);
  if (at !== undefined) return {...anchor,rows:lines.map((line,n) => at + n)};
  if (!anchor.end) return null;
  // The line changed, but not these words.
  const changed = rows.filter(row => row.text.includes(quote));
  if (changed.length !== 1) return null;
  const start = changed[0].text.indexOf(quote);
  return {...anchor,rows:[changed[0].index],start,end:start + quote.length};
}

module.exports = {inPage,inRows};
