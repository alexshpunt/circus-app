// The lines of extensions that the user does not want to see, in all chats of the app. A line has the same ID in each chat.
const KEY = 'circus.hidden-extension-lines';

function read() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { return []; }
}

/** changed(): another chat hid a line or brought one back. */
module.exports = function createHidden(changed) {
  let hidden = new Set(read());
  window.addEventListener('storage',({key}) => {
    if (key !== KEY) return;
    hidden = new Set(read());
    changed();
  });
  return {
    has:({id}) => hidden.has(id),
    set({id}, isHidden) {
      // The other chats can have changed the list since then.
      hidden = new Set(read());
      hidden[isHidden ? 'add' : 'delete'](id);
      // A full storage must not stop the choice.
      try { localStorage.setItem(KEY,JSON.stringify([...hidden])); }
      catch (error) { console.error('The hidden lines of extensions were not stored:',error); }
      changed();
    }
  };
};
