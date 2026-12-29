// How a folded chat shows its helpers: 'line' is a second line with their icons, 'stack' has their cards under it.
// One choice for all windows.
const HELPER_LOOK = 'circus.helper-look';
let stacksHelpers = false;
function readHelperLook() {
  // A page in a sandbox has no storage.
  try {stacksHelpers = localStorage.getItem(HELPER_LOOK) === 'stack'} catch {}
}
readHelperLook();
const helperLook = () => stacksHelpers ? 'stack' : 'line';
function setHelperLook(look) {
  stacksHelpers = look === 'stack';
  try {localStorage.setItem(HELPER_LOOK,look)} catch {}
  render();
}
// Another window changed it.
addEventListener('storage',({key}) => {
  if (key !== HELPER_LOOK) return;
  readHelperLook();
  if (state) render();
});
