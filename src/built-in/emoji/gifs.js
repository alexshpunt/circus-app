// The GIFs of KLIPY in the window. The search and the key are commands of the other half of this extension, see
// core-gifs.ts. So the agents and the window use one key, and the page never reads it.
const OLD_KEY = 'circus.emoji.klipy-key';

/** Loads a GIF of the search as a file. */
async function load({title,url}) {
  const answer = await fetch(url).catch(() => {});
  if (!answer?.ok) throw new Error('This GIF did not load.');
  return new File([await answer.blob()],`${title.slice(0,60)}.gif`,{type:'image/gif'});
}

/** run(words): runs the command with these words after circus. */
function createGifs(run) {
  // Until 2026-12-28 the window had the key. It stays here until Circus Core has it.
  const old = localStorage.getItem(OLD_KEY);
  const moved = old ? run(['gifs','key','--move',old]).then(() => localStorage.removeItem(OLD_KEY)).catch(error => console.warn('The key for the GIFs stays in the window:',error)) : undefined;
  async function ask(...words) {
    await moved;
    return run(['gifs',...words]);
  }
  return {
    load,
    hasKey:async () => (await ask('key')).hasKey,
    /** Tries the key at KLIPY and saves it. */
    saveKey:key => ask('key','--set',key),
    forgetKey:() => ask('key','--forget'),
    /**
     * The popular GIFs, or those for the words. Resolves with {items: [{title, width, height, preview, url}], hasMore},
     * or with {needsKey: true, problem} when there is no key or KLIPY refuses it.
     */
    page:({words,number}) => ask('search',...words.split(/\s+/).map(word => word.replace(/^-+/,'')).filter(Boolean),'--page',String(number),'--full')
  };
}

module.exports = {createGifs,load};
