// Looks for GIFs at KLIPY. The user has a key of their own, and it stays on this computer.
const KEY = 'circus.emoji.klipy-key',ADDRESS = 'https://api.klipy.com/api/v1/';
const PAGE = 24;
/** A larger GIF takes long to send, and its frames are not better for an agent. */
const MOST_BYTES = 2 * 1024 * 1024;

class WrongKey extends Error {}

function toItem({title,file}) {
  const small = file.sm ?? file.xs,shown = small.webp ?? small.gif;
  const gif = [file.md,file.sm,file.xs].map(size => size?.gif).find(gif => gif && gif.size <= MOST_BYTES) ?? small.gif;
  return {title:title || 'GIF',width:shown.width,height:shown.height,preview:shown.url,url:gif.url};
}

module.exports = {
  WrongKey,
  key:() => localStorage.getItem(KEY) ?? '',
  setKey:key => key ? localStorage.setItem(KEY,key) : localStorage.removeItem(KEY),
  /** The popular GIFs, or those for the words. Resolves with {items: [{title, width, height, preview, url}], hasMore}. */
  async page({key,words,number,signal}) {
    const facts = new URLSearchParams({page:number,per_page:PAGE,...(words && {q:words})});
    const answer = await fetch(`${ADDRESS}${encodeURIComponent(key)}/gifs/${words ? 'search' : 'trending'}?${facts}`,{signal})
      .catch(error => { throw error.name === 'AbortError' ? error : new Error('KLIPY does not answer. Is there a network?'); });
    const {result,data,errors} = await answer.json().catch(() => ({}));
    if (result) return {items:data.data.filter(({file}) => file?.sm || file?.xs).map(toItem),hasMore:!!data.has_next};
    const reason = errors?.message?.[0];
    if (/api key/i.test(reason)) throw new WrongKey('KLIPY does not know this key.');
    throw new Error(answer.status === 429 ? 'Too many searches in this hour. Try again later.' : reason || `KLIPY answered with the error ${answer.status}.`);
  },
  async load({title,url}) {
    const answer = await fetch(url).catch(() => {});
    if (!answer?.ok) throw new Error('This GIF did not load.');
    return new File([await answer.blob()],`${title.slice(0,60)}.gif`,{type:'image/gif'});
  }
};
