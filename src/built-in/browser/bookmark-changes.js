// Every tab, chat and window shows a change of the bookmarks at once.
module.exports = function shareChanges(bookmarks) {
  const channel = new BroadcastChannel('circus-bookmarks'),listeners = new Map();
  function tell() {
    for (const [tab,listener] of listeners) tab.isOpen() ? listener() : listeners.delete(tab);
  }
  const telling = change => async value => {
    await change(value);
    tell();
    channel.postMessage('changed');
  };
  channel.onmessage = tell;
  return {
    ...bookmarks,add:telling(bookmarks.add),remove:telling(bookmarks.remove),
    /** Calls the listener after each change, until the tab closes. */
    onChange:(tab, listener) => {listeners.set(tab,listener)}
  };
};
