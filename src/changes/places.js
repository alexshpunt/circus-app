// Finds the lines of a comment again after the diff changed. A comment without its lines stays in the list with its quote.
const {inRows} = require('files/again');
const {markOf} = require('contents/places');

// An added line that got into a commit is an unchanged one now. For the comment it is the same line.
const signed = (kind,text) => (kind === 'removed' ? '-' : '+') + text;

/** Where the lines of a comment are in the rows of now: {rows, side, start, end}, or null. */
function findRows(rows,{anchor,code = '',quote}) {
  const hidden = {old:'added',new:'removed'}[anchor.side],seen = rows.filter(({kind}) => kind !== hidden);
  const lines = code.split('\n').map(line => signed(line[0] === '-' ? 'removed' : '',line.slice(1)));
  // The words of a changed line can be in its old and in its new version. The comment is on one of them.
  const near = anchor.end ? seen.filter(({kind}) => signed(kind,'')[0] === lines[0][0]) : seen;
  const first = near.findIndex(({index}) => index >= anchor.rows[0]);
  const texts = near.map(({kind,text},index) => ({index,text:signed(kind,text)}));
  const found = inRows(texts,{anchor:{...anchor,rows:[first < 0 ? near.length : first]},code:lines.join('\n'),quote});
  if (!found) return null;
  // The sign stands before the words, unless the line is the same.
  const isMoved = anchor.end && texts[found.rows[0]].text !== lines[0];
  return {...found,rows:found.rows.map(at => near[at].index),...(isMoved && {start:found.start - 1,end:found.end - 1})};
}

/** Puts a comment to its lines in the document. page: stands for the lines of a comment that lost them. */
function settle(note,doc,{noteAt,documents,page}) {
  const mark = note.waiting ? note.mark : markOf(note),spot = doc && findRows(doc.diff.rows,mark);
  if (!spot) return Object.assign(note,{waiting:false,lost:mark.anchor,code:mark.code,range:null,rows:null,target:page});
  const {messages,text,...found} = noteAt(doc,spot);
  Object.assign(note,{waiting:false,lost:null},found);
  if (!note.mark || note.mark.sent) return note;
  // The message names the lines, so it follows them.
  const {scope,anchor,code} = markOf(note);
  if (scope !== note.mark.scope || JSON.stringify(anchor) !== JSON.stringify(note.mark.anchor)) {
    Object.assign(note.mark,{scope,anchor,code});
    documents.commit(note.mark);
  }
  return note;
}

/** A comment from an earlier start. It gets its lines when the diff is here. */
const waitFor = (mark,{page,fileName}) => ({doc:{name:mark.artifact,page,takesMany:true},mark,waiting:true,quote:mark.quote,code:mark.code,
  scope:mark.scope,source:`${fileName(mark.artifact)} · ${mark.scope}`,target:page,messages:[],text:mark.sent ? '' : mark.comment});

module.exports = {findRows,settle,waitFor};
