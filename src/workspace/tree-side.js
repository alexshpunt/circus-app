// The side of the file trees that the user chose for all chats and windows. The section with the buttons is in files/tree-side.js.
const KEY = 'circus.tree-side',SIDES = ['left','right'];

/** page: the window with the storage. changed: runs after another choice. */
module.exports = function keepTreeSide({page,changed}) {
  let side = SIDES[0];
  function read() {
    // A page in a sandbox has no storage.
    try {
      const value = page.localStorage.getItem(KEY);
      side = SIDES.includes(value) ? value : SIDES[0];
    } catch {}
  }
  read();
  // Another window changed it.
  page.addEventListener('storage',({key}) => {
    if (key !== KEY) return;
    read();
    changed();
  });
  return {
    get value() {return side},
    set(next) {
      side = next;
      try {page.localStorage.setItem(KEY,next)} catch {}
      changed();
    }
  };
};
