// The path that the user types in the dialog for a folder. A machine with Windows has other lines between the names.
const {shown} = require('links/names');
const lineOf = path => /^[a-z]:/i.test(path) ? '\\' : '/';

/** The whole path of what the user typed. A name alone is in the home. */
function wholeOf(text) {
  const typed = text.trim();
  if (!typed || typed === '~') return '~/';
  return /^(?:[~/]|[a-z]:)/i.test(typed) ? shown(typed) : '~/' + typed;
}
/** The folder up to the last line, and the start of the next name. */
function partsOf(path) {
  const at = path.lastIndexOf(lineOf(path)) + 1;
  return {folder:path.slice(0,at),start:path.slice(at)};
}
/** The path without the line at its end. The top of a disk keeps it. */
function bare(path) {
  const short = path.endsWith(lineOf(path)) ? path.slice(0,-1) : path;
  return !short || /^[a-z]:$/i.test(short) ? path : short;
}
const asFolder = path => bare(path) === path && !path.endsWith(lineOf(path)) ? path + lineOf(path) : path;
/** The folder around this one, or nothing at the top. `real` is the path without ~. */
function above(path, real) {
  const short = bare(path === '~/' ? real : path);
  return short.endsWith(lineOf(short)) ? '' : partsOf(short).folder;
}

module.exports = {wholeOf,partsOf,bare,asFolder,above};
