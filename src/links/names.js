// The parts of a path, on Linux and on Windows. The watcher has the two forms in real/names.mjs.
// Inside of Circus a full path of Windows has forward slashes, such as C:/shop/a.md, so that it compares and joins as each
// other path. The user, the programs and the agents get it as C:\shop\a.md, see shown().
const WINDOWS = /^(?:[a-z]:(?=[\\/]|$)|\\\\)/i;

/** The form for the work inside. A backslash in a name of Linux stays. */
const plain = path => WINDOWS.test(path) ? path.replaceAll('\\','/').replace(/^[a-z]/,disk => disk.toUpperCase()) : path;
/** The form for the user and for programs. */
const shown = path => WINDOWS.test(path) ? path.replaceAll('/','\\') : path;

const isFull = path => path.startsWith('/') || WINDOWS.test(path);
// An agent on Windows also writes src\pay.js. A name of Linux with a backslash is so rare that it only looks shorter.
const lastLine = path => Math.max(path.lastIndexOf('/'),path.lastIndexOf('\\'));
const withoutEnd = path => path.replace(/(?<=.)[\\/]+$/,'');

/** The last name, also of a folder with a slash at its end. */
function nameOf(path) {
  const whole = withoutEnd(path);
  return whole.slice(lastLine(whole) + 1) || whole;
}
/** What stands before the last name, or nothing. */
function folderOf(path) {
  const whole = withoutEnd(path);
  return whole.slice(0,Math.max(0,lastLine(whole)));
}
/** The path inside of this folder. Another path stays whole. */
function inside(path, folder) {
  const own = plain(path),start = folder && plain(folder).replace(/\/$/,'') + '/';
  return start && own.startsWith(start) ? own.slice(start.length) : own;
}
/** The path with ~ in place of the home. */
function fromHome(path, home) {
  if (!home) return shown(path);
  const own = plain(path),start = plain(home);
  return own === start || own.startsWith(start + '/') ? '~' + own.slice(start.length) : shown(own);
}
/** The path with the home in place of ~. */
const withHome = (path, home) => plain(path.replace(/^~(?=$|[\\/])/,() => home));

module.exports = {plain,shown,isFull,nameOf,folderOf,inside,fromHome,withHome};
