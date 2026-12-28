// The width of the text that the user chose, one for all chats and windows. The button and its menu are in text-width.js.
const KEY = 'circus.text-width';

/** page: the window with the storage. changed: runs after another choice. */
module.exports = function keepTextWidth({page,changed}) {
  let width = 'wide';
  width = stored();

  function stored() {
    // A page in a sandbox has no storage.
    try {
      const value = page.localStorage.getItem(KEY);
      return ['wide','medium','narrow'].includes(value) ? value : 'wide';
    } catch {return width}
  }
  // Another window changed it.
  page.addEventListener('storage',({key}) => {
    if (key !== KEY) return;
    width = stored();
    changed();
  });
  return {
    get value() {return width},
    set(next) {
      width = next;
      try {page.localStorage.setItem(KEY,width)} catch {}
      changed();
    }
  };
};
