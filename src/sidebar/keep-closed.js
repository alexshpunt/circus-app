// Whether a closed chat or project goes to the archive. One choice for all windows, and without one it does.
const NO_ARCHIVE = 'circus.no-archive';
let skipsArchive = false;
function readKeepsClosed() {
  // A page in a sandbox has no storage.
  try {skipsArchive = localStorage.getItem(NO_ARCHIVE) === 'true'} catch {}
}
readKeepsClosed();
const keepsClosed = () => !skipsArchive;
// The buttons of the rows name what they do.
const closeWord = () => keepsClosed() ? 'Archive' : 'Close';
function setKeepsClosed(value) {
  skipsArchive = !value;
  try {localStorage.setItem(NO_ARCHIVE,skipsArchive)} catch {}
  render();
}
// Another window changed it.
addEventListener('storage',({key}) => {
  if (key !== NO_ARCHIVE) return;
  readKeepsClosed();
  if (state) render();
});
