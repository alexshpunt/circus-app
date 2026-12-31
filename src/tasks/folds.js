// What the user opened and closed in the tab Tasks. It stays after a restart.
const KEY = 'circus.task-folds',MOST = 500;

function stored() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { return []; }
}
/** A Map from the key of a fold to true when it is open. */
class Folds extends Map {
  set(key, isOpen) {
    // The oldest ones are of tasks that are finished for long, and they go first.
    this.delete(key);
    super.set(key,isOpen);
    if (!this.isReady) return this;
    try { localStorage.setItem(KEY,JSON.stringify([...this].slice(-MOST))); }
    // No state: the storage of the browser is full.
    catch (error) { console.error('The open rows of the tasks were not stored:',error); }
    return this;
  }
}
/** entries: those of another chat, or else the stored ones. */
module.exports = (entries = stored()) => Object.assign(new Folds(entries),{isReady:true});
