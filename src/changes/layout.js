// Draws the head and the lines of one file, in one column or with the old and the new file side by side.
const {sizeText} = require('files/formats');

module.exports = function createLayout({diffParts,codeRow,codeGap,changeCount,fileFate,fateWords,fileName,chevron,esc}) {
  function head({name,diff,changes}) {
    const fate = fileFate(changes), folder = name.slice(0,name.lastIndexOf('/') + 1).replace(/\/$/,'');
    const said = fate && fate !== 'rewritten' ? `<span class="fate">${fateWords[fate][0]}${changes.from ? ' from ' + esc(changes.from) : ''}</span>` : '';
    return `<summary title="${esc(name)}"><strong>${esc(fileName(name))}</strong>${chevron()}
      <span class="argument">${[said,esc(folder)].filter(Boolean).join(' · ')}</span>${changes.binary || changes.isSame || changes.unread || changes.large && changes.added === undefined ? '' : changeCount(diff)}</summary>`;
  }

  /** What stands in place of the lines, or nothing. */
  function noteOf({binary,large,unread,held,isSame,mode,deleted,before,from,size}) {
    if (binary) return `This is a binary file${size === undefined ? '' : ` of ${sizeText(size)}`}. It has no lines to compare.`;
    if (large) return 'This change is too long to show here.';
    if (unread) return `This folder has many new files. Only the first ${unread} show their lines.`;
    if (held) return `<button class="mainbtn" title="The change is long, so its lines come after a press">Show the lines</button>`;
    if (!isSame) return '';
    if (deleted || before === '') return 'The file is empty.';
    return mode ? 'Only the permissions of the file changed.' : from ? 'Only the name of the file changed.' : 'The lines are the same.';
  }

  // Changes that follow each other without a line between them are one block.
  function blocksOf(rows) {
    const blocks = [];
    for (const row of rows) {
      if (row.kind === 'same') continue;
      if (blocks.at(-1)?.at(-1).index === row.index - 1) blocks.at(-1).push(row);
      else blocks.push([row]);
    }
    return blocks;
  }

  function splitRows(rows) {
    const old = [], fresh = [];
    let lines = 0;
    const filler = count => count > 0 ? `<div class="code-fill" style="grid-row:span ${count}"></div>` : '';
    for (let at = 0; at < rows.length;) {
      if (rows[at].kind === 'same') {
        const row = rows[at++];
        old.push(codeRow({...row,number:row.old}));
        fresh.push(codeRow(row));
        lines++;
        continue;
      }
      const start = at;
      while (at < rows.length && rows[at].kind !== 'same') at++;
      const block = rows.slice(start,at);
      const removed = block.filter(row => row.kind === 'removed'), added = block.filter(row => row.kind === 'added');
      const height = Math.max(removed.length,added.length);
      old.push(...removed.map(codeRow),filler(height - removed.length));
      fresh.push(...added.map(codeRow),filler(height - added.length));
      lines += height;
    }
    const side = (name,html) => `<div class="code-side" data-side="${name}" style="grid-row:1 / span ${lines}">${html.join('')}</div>`;
    return `<div class="split-code">${side('old',old)}${side('new',fresh)}</div>`;
  }

  function html(rows,split) {
    const draw = part => split ? splitRows(part) : part.map(codeRow).join('');
    const parts = diffParts(rows).map(part => part.folded ? codeGap(part.rows,'unchanged lines',draw(part.rows)) : draw(part.rows));
    return `<div class="code-rows diff">${parts.join('')}</div>`;
  }
  return {head,noteOf,blocksOf,html};
};
