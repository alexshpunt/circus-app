// Whether the menus of the chats and projects have Archive next to Delete, and whether × on a chat archives or deletes it.
// One choice for all windows, and without one there is an archive.
const NO_ARCHIVE = 'circus.no-archive';
let skipsArchive = false;
function readKeepsClosed() {
  // A page in a sandbox has no storage.
  try {skipsArchive = localStorage.getItem(NO_ARCHIVE) === 'true'} catch {}
}
readKeepsClosed();
const keepsClosed = () => !skipsArchive;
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
