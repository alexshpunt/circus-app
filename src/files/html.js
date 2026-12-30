// An HTML file in Files. It runs in a frame (live-page/frame.js), and its pictures, styles and scripts come from the disk.
const createFrame = require('live-page/frame');
const createPageMarks = require('live-page/marks');
const {formatOf} = require('files/formats');
const {isFull} = require('links/names');
// More than this does not go into one page. What is left out is missing in it.
const MOST_BYTES = 64 * 1024 * 1024;
const START_MS = 3000; // a script that hangs does not hold the comments
const PLACES_MS = 1000;
const TYPES = {css:'text/css',js:'text/javascript',mjs:'text/javascript',json:'application/json',woff:'font/woff',woff2:'font/woff2',ttf:'font/ttf',otf:'font/otf',vtt:'text/vtt',html:'text/html'};
const CSS_ADDRESS = /(@import\s+)(['"])(.*?)\2|url\(\s*(['"]?)(.*?)\4\s*\)/gi;
const ADDRESSES = [['img,script,audio,video,source,track,input,embed','src'],['link[rel~=stylesheet i]','href'],['video','poster'],['object','data'],['image,use','href']];

const typeOf = path => TYPES[/\.(\w+)$/.exec(path)?.[1].toLowerCase()] ?? formatOf(path)?.type;
// The scripts of the page can read what stands in it. So a file outside of the project is only there for a page that lies
// above it, and a file that no page shows, such as a key, is never there.
const belongsTo = (path,name) => !!typeOf(path) && (!isFull(path) || path.startsWith(name.slice(0,name.lastIndexOf('/') + 1) || '//'));

const within = (promise,ms) => Promise.race([promise,new Promise(resolve => setTimeout(resolve,ms))]);
const addressOf = (blob,type) => new Promise((resolve,reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(new Blob([blob],{type}));
});

/** Runs the work once for each path, and gives its result again. */
function once(work) {
  const results = new Map();
  return path => {
    if (!results.has(path)) results.set(path,work(path));
    return results.get(path);
  };
}

/** The text of an HTML file in the encoding that it names. */
async function textOf(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer()),start = new TextDecoder('latin1').decode(bytes.subarray(0,1024));
  const named = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : /charset\s*=\s*["']?([\w-]+)/i.exec(start)?.[1];
  try {
    return new TextDecoder(named || 'utf-8').decode(bytes);
  } catch {
    return new TextDecoder().decode(bytes);
  }
}

/**
 * Returns {html, used}: the document with all files of the project in it, and what each of these files was then.
 * pathOf(from, href): the path that the file `from` means, or nothing for the web. read(path, most): its Blob, or null
 * when it is not there or larger than that. stampOf(path): changes with the file.
 */
async function wholePage(name,blob,{pathOf,read,stampOf}) {
  const html = new DOMParser().parseFromString(await textOf(blob),'text/html'),used = new Map();
  let left = MOST_BYTES;

  const contentOf = once(async path => {
    // First the stamp: a change during the reading loads the page once more.
    used.set(path,await stampOf(path).catch(() => null));
    const content = await read(path,left).catch(() => null);
    // The other files came meanwhile.
    if (!content || content.size > left) return null;
    left -= content.size;
    return content;
  });
  const takeFile = once(async path => {
    const content = await contentOf(path);
    return content && addressOf(content,typeOf(path));
  });
  // Not once for the page: two styles that import each other would wait for each other forever.
  async function takeStyle(path,above) {
    const content = await contentOf(path);
    return content && addressOf(new Blob([await styled(await content.text(),path,[...above,path])]),TYPES.css);
  }
  function fileAt(href,from,above) {
    const path = href && pathOf(from,href.trim());
    // A style that imports itself has nothing to add.
    if (!path || above.includes(path) || !belongsTo(path,name)) return null;
    return /\.css$/i.test(path) ? takeStyle(path,above) : takeFile(path);
  }
  async function styled(css,from,above = []) {
    const found = [...css.matchAll(CSS_ADDRESS)];
    const files = await Promise.all(found.map(match => fileAt(match[3] ?? match[5],from,above)));
    let text = '',at = 0;
    for (const [i,match] of found.entries()) {
      text += css.slice(at,match.index) + (files[i] ? `${match[1] ?? ''}url("${files[i]}")` : match[0]);
      at = match.index + match[0].length;
    }
    return text + css.slice(at);
  }

  const work = ADDRESSES.flatMap(([selector,attribute]) => [...html.querySelectorAll(selector)].map(async element => {
    // The browser takes the sharpest of a set. One picture is enough here.
    const set = element.getAttribute('srcset')?.trim().split(/\s+/)[0];
    element.removeAttribute('srcset');
    const file = await fileAt(element.getAttribute(attribute) || attribute === 'src' && set,name,[]);
    if (!file) return;
    if (element.localName === 'source' && element.parentElement.localName === 'picture') element.setAttribute('srcset',file);
    else element.setAttribute(attribute,file);
  }));
  for (const style of html.querySelectorAll('style')) work.push(styled(style.textContent,name).then(css => {style.textContent = css}));
  for (const element of html.querySelectorAll('[style]')) work.push(styled(element.getAttribute('style'),name).then(css => element.setAttribute('style',css)));
  await Promise.all(work);
  return {html,used};
}

/**
 * Shows the page of an entry in its own frame. follow(href, outside) opens a link. lost(note): the words of a comment
 * are gone or back. told(message): what else the page tells, such as its height. The rest: see live-page/marks.js.
 */
function showPage(entry,{follow,lost,told = () => {},...view}) {
  const {page} = entry;
  let started,placed,scroll = null;
  const frame = createFrame({name:entry.name,
    onLeave:() => marks.lose(),
    onMessage({link,shortcut,loaded,...message}) {
      if (link) follow(link.href,link.outside);
      if (shortcut) page.dispatchEvent(new KeyboardEvent('keydown',{key:shortcut.key,code:shortcut.code,shiftKey:shortcut.shift,ctrlKey:true,bubbles:true,cancelable:true}));
      marks.take(message);
      told(message);
      if (message.places) placed?.();
      if (!loaded) return;
      if (scroll) frame.tell({scrollTo:scroll});
      scroll = null;
      started?.();
    }});
  const marks = createPageMarks({...view,place:page,page:frame,
    givesWay:value => frame.element.classList.toggle('away',value),
    found(note,isThere) {
      if (!!note.lost === !isThere) return;
      note.lost = isThere ? null : note.place;
      lost(note);
    }});
  page.classList.add('framed-page');
  page.replaceChildren();
  marks.addSheet(entry);
  page.append(entry.sheet,frame.element);
  page.onfocus = () => {if (!marks.aside()) frame.focus()};
  Object.assign(entry.places,{
    surface:() => entry.sheet,
    bring:marks.bring,
    /** A comment that was here before keeps what it has on the sheet. */
    find(mark,note) {
      if (!mark.anchor.css) return null;
      if (!note.siteId) return marks.restore(entry,mark);
      const {place,siteId,source,target,rows} = note;
      return {place,siteId,source,target,rows};
    }
  });
  marks.show(entry);

  return {
    ...marks,
    /** Resolves when the page can find the places of its comments. */
    async load(html) {
      if (entry.view) scroll = [entry.view.x,entry.view.y];
      marks.lose();
      const start = new Promise(resolve => {started = resolve});
      frame.show(html);
      await within(start,START_MS);
    },
    /** Resolves when it is known which comments have a place. */
    whenPlaced:() => within(new Promise(resolve => {placed = resolve}),PLACES_MS),
    close() {
      frame.close();
      page.onfocus = null;
      page.classList.remove('framed-page');
      for (const key of ['places','real','sheet']) delete entry[key];
    }
  };
}
module.exports = {wholePage,showPage};
