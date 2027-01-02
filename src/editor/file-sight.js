// What Circus can show of a file that did not go yet. It lies in the window and not on a disk, but each kind looks as in
// an answer (embeds/kinds.js). The small view is in file-tile.js, the large one in image-viewer.js.
const {formatOf,textKind,encodingOf} = require('files/formats');
const {KINDS} = require('embeds/kinds');
const {wholePage} = require('files/html');
const createFrame = require('live-page/frame');
const {open:openLink} = require('links/index');
// As in Files (files/disk.js): the colors of a longer text take too long.
const TEXT_BYTES = 2_000_000,FIRST_BYTES = 6000;
const PICTURES = /^image\/(png|jpeg|gif|webp|avif|bmp)$/i;
// Windows says that a TypeScript file is a film, such as video/mp2t or video/vnd.dlna.mpeg-tts.
const FILMS = /^video\/(?!mp2t|vnd)/i;
// A script that hangs does not hold its frame forever. Until then the tile has the name of the file.
const STILL_MS = 30_000;

/** picture, film, sound or html. Nothing for a file that its bytes have to explain. */
function kindOf({name,type = ''}) {
  if (/^audio\//i.test(type)) return 'sound';
  const known = formatOf(name)?.kind;
  if (known) return known;
  return PICTURES.test(type) ? 'picture' : FILMS.test(type) ? 'film' : undefined;
}
const blobOf = async ({file,url}) => file ?? (await fetch(url)).blob();

/** The start of a text, or nothing when the file is no text. */
async function textOf(asset,most) {
  const blob = await blobOf(asset),isWhole = blob.size <= most,bytes = new Uint8Array(await blob.slice(0,most).arrayBuffer());
  const encoding = encodingOf(bytes,isWhole);
  return encoding && new TextDecoder(encoding).decode(bytes,{stream:!isWhole});
}
/** tools: {render, steps}, see embeds/index.js. */
function drawText({name},text,{render,steps}) {
  const draw = textKind(name) === 'markdown' ? KINDS.markdown : KINDS.code,view = draw({path:name,text,render,steps}).view();
  view.open?.();
  // The file lies nowhere, so only an address of the web leads to a place.
  for (const link of view.element.querySelectorAll('a[href]')) if (!/^(https?|mailto):/i.test(link.getAttribute('href'))) link.removeAttribute('href');
  return view.element;
}

const NO_FILES = {pathOf() {},read:async () => null,stampOf:async () => null};
/** Runs the page in a frame of this element. Resolves when it is there. */
function startPage(asset,box,onLink = () => {}) {
  const {promise:loaded,resolve} = Promise.withResolvers();
  const frame = createFrame({name:asset.name,onLeave() {},onMessage({link,loaded}) {
    if (link) onLink(link.href,link.outside);
    if (loaded) resolve();
  }});
  box.append(frame.element);
  const shown = blobOf(asset).then(blob => wholePage(asset.name,blob,NO_FILES)).then(({html}) => frame.show(html));
  return {frame,ready:shown.then(() => loaded)};
}
/** A picture of the page. A page that runs in each miniature would work all the time. */
async function stillOf(asset) {
  const box = document.createElement('span');
  box.className = 'page-studio';
  box.inert = true;
  document.body.append(box);
  const {frame,ready} = startPage(asset,box);
  try {
    return await Promise.race([ready.then(() => frame.picture()),new Promise(resolve => setTimeout(resolve,STILL_MS))]);
  } finally {
    frame.close();
    box.remove();
  }
}

/** The file in the large preview: {element, close()}. */
function drawLarge(asset,kind,tools) {
  if (kind === 'film') {
    const film = Object.assign(document.createElement('video'),{controls:true,autoplay:true,src:asset.url});
    film.setAttribute('aria-label',asset.name);
    return {element:film,close:() => film.pause()};
  }
  const sheet = document.createElement('div');
  sheet.className = 'file-sheet';
  sheet.tabIndex = 0;
  if (kind === 'html') {
    sheet.classList.add('page-sheet');
    const {frame} = startPage(asset,sheet,openLink);
    return {element:sheet,close:() => frame.close()};
  }
  textOf(asset,TEXT_BYTES).then(text => sheet.append(drawText(asset,text,tools)));
  return {element:sheet,close() {}};
}

/** What the miniature shows: {picture} or {text}, or null for a file without a preview. */
async function firstSight(asset,kind) {
  if (kind === 'html') {
    const picture = await stillOf(asset);
    return picture ? {picture} : null;
  }
  const text = await textOf(asset,FIRST_BYTES);
  return text?.trim() ? {text} : null;
}
module.exports = {kindOf,firstSight,drawText,drawLarge};
