// The two widths of the text that the user chose for all chats and windows: for a chat alone, and for a chat with its side
// panel open. The section with the buttons is in text-width.js.
const KEYS = {alone:'circus.text-width',beside:'circus.text-width.beside-panel'};
const DEFAULTS = {alone:'wide',beside:'narrow'};

/** page: the window with the storage. changed: runs after another choice. */
module.exports = function keepTextWidth({page,changed}) {
  let widths = DEFAULTS;
  widths = stored();

  function stored() {
    const read = place => {
      const value = page.localStorage.getItem(KEYS[place]);
      return ['wide','medium','narrow'].includes(value) ? value : DEFAULTS[place];
    };
    // A page in a sandbox has no storage.
    try {return {alone:read('alone'),beside:read('beside')}} catch {return widths}
  }
  // Another window changed it.
  page.addEventListener('storage',({key}) => {
    if (!Object.values(KEYS).includes(key)) return;
    widths = stored();
    changed();
  });
  return {
    get value() {return widths},
    /** place: `alone`, or `beside` the open side panel. */
    set(place,width) {
      widths = {...widths,[place]:width};
      try {page.localStorage.setItem(KEYS[place],width)} catch {}
      changed();
    }
  };
};
