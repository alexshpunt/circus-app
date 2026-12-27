// Names a set of lines of a diff for the reader and for the agent.
const signs = {added:'+',removed:'-',same:' '};

function span(numbers) {
  const first = numbers[0], last = numbers.at(-1);
  return first === last ? 'line ' + first : `lines ${first}–${last}`;
}

// The numbers are those of the new file. Removed lines exist only in the old one and say so.
function scopeOf(rows) {
  const removed = rows.filter(row => row.kind === 'removed').map(row => row.number);
  const kept = rows.filter(row => row.kind !== 'removed').map(row => row.number);
  return [kept.length && span(kept),removed.length && 'removed ' + span(removed)].filter(Boolean).join(', ');
}

const codeOf = rows => rows.map(row => signs[row.kind] + row.text).join('\n');
const quoteOf = rows => rows.map(row => row.text.trim()).filter(Boolean).join('\n') || 'Empty line';

module.exports = {scopeOf,codeOf,quoteOf};
