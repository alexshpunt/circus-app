// The emoji of the user: the last used ones and the favorites. All chats and both popups share them.
const {of} = require('./find-emoji');
const RECENT = 'circus.emoji.recent',FAVORITES = 'circus.emoji.favorites',MOST_RECENT = 18;

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)).map(of).filter(Boolean); } catch { return []; }
}
function write(key, signs) {
  // A full or closed storage only means that Circus does not remember it.
  try { localStorage.setItem(key,JSON.stringify(signs)); } catch {}
}
const signsOf = key => read(key).map(({sign}) => sign);

module.exports = {
  recent:() => read(RECENT),
  favorites:() => read(FAVORITES),
  remember(sign) { write(RECENT,[sign,...signsOf(RECENT).filter(other => other !== sign)].slice(0,MOST_RECENT)); },
  /** A new favorite goes to the end, so the others keep their places. */
  toggleFavorite(sign) {
    const signs = signsOf(FAVORITES);
    write(FAVORITES,signs.includes(sign) ? signs.filter(other => other !== sign) : [...signs,sign]);
  }
};
