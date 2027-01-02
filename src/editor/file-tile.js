// A file that waits in a draft, as small as a picture on the shelf: a film shows its first frame, a text and a page their
// start, and a sound has its player. A press opens the large preview. All other files have only their name.
const fileLabel = require('message/file-label');
const {firstSight,drawText,drawLarge} = require('editor/file-sight');
// Many films begin with a black frame.
const FIRST_FRAME = '#t=0.1';
// A tile that is drawn again shows at once what it found before.
const sights = new WeakMap(),views = new WeakMap();
const lengthOf = seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2,'0');

function create(tag,className,...children) {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...children);
  return node;
}

/** open(tile): the large preview. tools: {render, steps}, see embeds/index.js. */
module.exports = function createFileTiles({textIcon,esc,open,...tools}) {
  function labelOf({name,size},media) {
    const label = create('span','filename');
    label.title = name;
    label.innerHTML = fileLabel({name,media,size,esc});
    return label;
  }
  const cardOf = (asset,media) => create('span','resource',labelOf(asset,media));
  function openTile(asset,kind,look,...children) {
    const tile = create('button','open-image file-tile ' + look,...children);
    tile.type = 'button';
    tile.title = 'Preview ' + asset.name;
    tile.setAttribute('aria-label',tile.title);
    tile.onclick = () => open(tile);
    views.set(tile,{name:asset.name,draw:() => drawLarge(asset,kind,tools)});
    return tile;
  }

  function filmTile(asset) {
    const film = Object.assign(document.createElement('video'),{muted:true,preload:'metadata',src:asset.url + FIRST_FRAME}),time = create('small','');
    const sign = create('span','film-sign');
    sign.innerHTML = textIcon('play');
    sign.append(time);
    const tile = openTile(asset,'film','film-tile',film,sign);
    film.onloadedmetadata = () => {
      // A film that a browser recorded does not know its length.
      if (Number.isFinite(film.duration)) time.textContent = lengthOf(film.duration);
    };
    film.onerror = () => tile.replaceWith(cardOf(asset,'video'));
    return tile;
  }
  function soundTile(asset) {
    const sound = Object.assign(document.createElement('audio'),{controls:true,preload:'metadata',src:asset.url});
    sound.setAttribute('aria-label',asset.name);
    return create('span','resource sound-tile',labelOf(asset,'audio'),sound);
  }
  function documentTile(asset,kind,{picture,text}) {
    const sight = create('span','file-sight');
    sight.inert = true;
    if (picture) sight.append(Object.assign(document.createElement('img'),{src:picture,alt:''}));
    else {
      const start = drawText(asset,text,tools);
      // Without the numbers of the lines.
      start.classList.add('plain');
      sight.append(create('span','small-sheet',start));
    }
    return openTile(asset,kind,'document-tile',sight,labelOf(asset));
  }
  return function fileTile(asset,kind) {
    if (kind === 'film') return filmTile(asset);
    if (kind === 'sound') return soundTile(asset);
    const known = sights.get(asset);
    if (known) return documentTile(asset,kind,known);
    const card = cardOf(asset);
    // A file that cannot be read still has its name, and the message says what is wrong with it.
    if (known === undefined) firstSight(asset,kind).catch(() => null).then(sight => {
      sights.set(asset,sight);
      if (sight) card.replaceWith(documentTile(asset,kind,sight));
    });
    return card;
  };
};
/** What the large preview shows for a tile: {name, draw()}. */
module.exports.viewOf = tile => views.get(tile);
