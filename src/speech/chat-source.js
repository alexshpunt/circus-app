// Who turns the recordings of one chat into text: the one of the settings, or another one that the user chose only for
// this chat. The page of the chat keeps the choice itself, so no recording goes to the wrong one before an extension runs.
const KEY = 'circus.transcribed-by',NOBODY = 'nobody';

/**
 * source: see source.js. chat(): the ID of the chat, which a new chat gets later. page: the window with the storage.
 * state(), latest(), watch(run) and transcribe(file) are those of the source, for this chat. choice() gives the own choice,
 * {source, model}, or undefined. model is only there for a service, and source is "nobody" for no text.
 */
module.exports = function createChatSource({source,chat,page = window}) {
  const watchers = new Set();
  function choices() {
    // A page in a sandbox has no storage.
    try { return JSON.parse(page.localStorage.getItem(KEY)) ?? {}; } catch { return {}; }
  }
  const choice = () => choices()[chat()];
  const own = state => {
    const by = choice();
    return by ? {...state,used:by.source === NOBODY ? null : by.source} : state;
  };
  return {
    choice,
    choose(by) {
      const {[chat()]:_,...others} = choices();
      try { page.localStorage.setItem(KEY,JSON.stringify(by ? {...others,[chat()]:by} : others)); } catch {}
      for (const run of [...watchers]) run();
    },
    state:() => own(source.state()),
    latest:async () => own(await source.latest()),
    transcribe:file => source.transcribe(file,choice()),
    watch(run) {
      const stop = source.watch(run);
      watchers.add(run);
      return () => {
        stop();
        watchers.delete(run);
      };
    }
  };
};
