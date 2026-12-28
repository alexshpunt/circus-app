// A file of code or text: numbered lines with the comments of Changes. The file is a diff without changes.
// The browser lays out only the blocks of lines near the screen, so a long file does not stop the window.
const BLOCK_ROWS = 200;
// These lines are there at once. The others follow in parts that leave the window time for the user.
const FIRST_ROWS = 5000, PART_MS = 20;

function addBlock(box,rows,from,codeRow) {
  const part = rows.slice(from,from + BLOCK_ROWS);
  box.insertAdjacentHTML('beforeend',`<div class="code-block" style="--rows:${part.length}">${part.map(codeRow).join('')}</div>`);
}
async function addRest(box,rows,codeRow) {
  let stop = 0;
  for (let from = FIRST_ROWS; from < rows.length; from += BLOCK_ROWS) {
    if (performance.now() > stop) {
      await scheduler.yield();
      stop = performance.now() + PART_MS;
    }
    addBlock(box,rows,from,codeRow);
  }
}

/** Returns a promise only for a long text, whose last lines come later. */
module.exports = function drawText(doc,{editDiff,codeRow,fileName,notes}) {
  const {rows} = editDiff({path:doc.name,after:doc.file.text});
  doc.diff = {rows:rows.map(row => ({...row,kind:'same'}))};
  doc.element = doc.page;
  doc.page.classList.add('diff-page','text-page');
  doc.page.innerHTML = '<div class="code-rows diff"></div>';
  const box = doc.page.firstChild, all = doc.diff.rows;
  for (let from = 0; from < Math.min(all.length,FIRST_ROWS); from += BLOCK_ROWS) addBlock(box,all,from,codeRow);
  const {noteAt} = require('changes/line-notes')({page:doc.page,docOf:() => doc,fileName,notes,anchor:{file:true},
    codeText:lines => lines.map(({text}) => text).join('\n')});
  // The agent can change the file after the comment.
  doc.places = {find(mark) {
    const place = mark.anchor.rows && require('files/again').inRows(doc.diff.rows,mark);
    return place ? noteAt(doc,place) : null;
  }};
  doc.goTo = line => {
    const row = doc.page.querySelector(`[data-row="${Math.min(line,doc.diff.rows.length) - 1}"]`);
    if (row) require('files/show-line')(row);
  };
  if (all.length > FIRST_ROWS) return addRest(box,all,codeRow);
};
