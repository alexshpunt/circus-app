// Files and pages in the answers of the agent and in its questions. markup.js leaves an empty place for each of them, and
// here it gets its content when it comes near the screen.
const {formatOf,sizeText} = require('files/formats');
const {placeOf} = require('embeds/markup');
const {createCache,createHeights,nameOf,withMemory} = require('embeds/memory');
const {readPage,drawPage} = require('embeds/page');
const pathFrom = require('links/path');
const {setPlace} = require('links/where');
const NEAR = '900px';
const RANGE = /^(.*\.\w+):(\d+)(?:-(\d+))?(?::\d+)?$/;
// The rest of a long file is one press away in Files.
const MOST_LINES = 400;
const MOST_FILES = 60,MOST_LETTERS = 24_000_000;

function create(tag,properties = {},...children) {
  const node = Object.assign(document.createElement(tag),properties);
  node.append(...children);
  return node;
}

/**
 * render: the Markdown of a file. steps: {editDiff, codeRow, esc}. openLink: opens a web address. openFile(name): in Files.
 * fill(values): the values of a form go to the message field. changed(work): work changes the height of an answer.
 */
module.exports = function createEmbeds({render,steps,openLink,openFile,fill,changed}) {
  const drawn = new WeakSet(),places = new WeakMap(),frames = new Map();
  // drawings: what each place shows, {draw(box), used, weight}. contents: the files behind them.
  const drawings = createCache({most:MOST_LETTERS,weigh:({weight = 0}) => weight + 2000}),contents = createCache({most:MOST_FILES});
  const heights = createHeights(),names = new WeakMap(),disks = new WeakMap();
  let files;

  const placeFor = box => places.get(box) ?? files;
  function diskFor({disk}) {
    if (disk && !disks.has(disk)) disks.set(disk,withMemory(disk,contents));
    return disks.get(disk);
  }
  function nameFor(box) {
    if (!names.has(box)) names.set(box,nameOf(JSON.stringify([placeFor(box)?.project(),{...box.dataset}])));
    return names.get(box);
  }
  /** An empty place is as high as it was the last time. */
  function hold(box) {
    const height = heights.get(nameFor(box));
    if (height) box.style.minHeight = height + 'px';
  }
  const sizes = new ResizeObserver(entries => {
    for (const {target} of entries) if (target.isConnected && !target.style.minHeight) heights.set(nameFor(target),target.offsetHeight);
  });

  const near = new IntersectionObserver(entries => {
    for (const {target,isIntersecting} of entries) if (isIntersecting && files) {
      near.unobserve(target);
      draw(target).catch(error => put(target,note(error.message)));
    }
  // The chat scrolls by itself, and the first margin does not count there.
  },{rootMargin:NEAR,scrollMargin:NEAR});

  /** The way to the file. A press and the right button work as on each link to a file (links/files.js). */
  function linkTo(path,...more) {
    const link = create('a',{textContent:path.split('/').at(-1)});
    link.setAttribute('href',path.split('/').map(encodeURIComponent).join('/').replaceAll('%3A',':'));
    return create('span',{className:'embed-head'},link,...more);
  }
  const note = text => create('span',{className:'embed-note',textContent:text});
  const small = text => create('small',{textContent:text});

  /** The next content of this place comes. */
  function empty(box) {
    for (const [inside,{frame,owner}] of frames) if (owner === box) {
      frame.close();
      frames.delete(inside);
    }
  }
  /** The place is as high as its content from now on. */
  function put(box,...parts) {
    empty(box);
    changed(() => {
      box.replaceChildren(...parts);
      box.style.minHeight = '';
    });
    sizes.observe(box);
  }

  /** Reads what a place shows: {draw(box), used, weight}. used: the files behind it with their stamps. */
  async function readFile({path:named,words,width,height},{project},disk) {
    const name = named.replace(/^\.\//,'');
    const only = (...parts) => ({draw:box => put(box,...parts),used:null});
    if (!disk) return only(note(`${words || name} is not in this sample`));
    let [,path = name,first,last = first] = RANGE.exec(name) ?? [];
    let found = await disk.find(path);
    if (!found && first) [found,path,first] = [await disk.find(name),name];
    if (!found) return only(note(`No file ${name}`));
    if (found.folder) return only(linkTo(name));
    const format = formatOf(path),used = new Map([[found.path,await disk.stampOf(found.path)]]);
    if (format?.kind === 'html' && !first) {
      // The files of the page are named as in the project.
      const own = pathFrom('x',found.path,project()),page = await readPage({name:own,blob:await disk.blob(found.path),disk,project});
      return {used:new Map([...used,...page.used]),weight:page.weight,draw(box) {
        const inside = create('div',{className:'embed-page'});
        show(box,inside,[linkTo(name),inside],page,{name:own,height,project});
      }};
    }
    if (format && format.kind !== 'html') {
      const {blob} = await disk.load(found.path),url = URL.createObjectURL(blob);
      if (format.kind === 'picture') {
        // The browser keeps the picture while something shows it, so the next one is there at once.
        const picture = create('img',{alt:words || path.split('/').at(-1),src:url,decoding:'sync'});
        if (width) picture.style.width = width + 'px';
        await picture.decode().catch(() => {});
        return {used,draw(box) {
          const copy = picture.cloneNode();
          copy.title = box.closest('a') ? '' : words ?? '';
          put(box,copy);
        }};
      }
      return {used,draw(box) {
        const player = create(format.kind === 'film' ? 'video' : 'audio',{controls:true,preload:'metadata',src:url});
        player.setAttribute('aria-label',words || path);
        put(box,linkTo(name),player);
      }};
    }
    const {kind,text,size} = await disk.load(found.path);
    if (text === undefined) return {used,draw:box => put(box,linkTo(name,small(sizeText(size))))};
    const asText = (className,html,...more) => ({used,weight:html.length,
      draw:box => put(box,linkTo(name,...more.map(small)),create('div',{className:'embed-text ' + className,tabIndex:0,innerHTML:html}))});
    if (kind === 'markdown' && !first) return asText('md',render(text));
    const {rows} = steps.editDiff({path,after:text}),from = first ? first - 1 : 0;
    const shown = rows.slice(from,Math.min(first ? Number(last) : rows.length,from + MOST_LINES));
    return asText('code-rows',shown.map(row => steps.codeRow({...row,kind:'same',index:undefined})).join(''),...words ? [words] : []);
  }
  /** Puts these parts into the place, with the page in one of them. The place keeps its height until the page has its own. */
  function show(box,inside,parts,page,{name,height,project}) {
    const known = nameFor(box) + ' page';
    empty(box);
    if (name) setPlace(inside,() => ({folder:project(),name}));
    changed(() => box.replaceChildren(...parts));
    const frame = drawPage(inside,page,{name,height:Number(height),likely:heights.get(known),fill,changed,
      sized(pixels) {
        box.style.minHeight = '';
        heights.set(known,pixels);
        sizes.observe(box);
      },
      open(href,outside) {
        const path = pathFrom(name || 'answer.html',href,project());
        if (path) openFile(path);
        else openLink(href,outside);
      }});
    frames.set(inside,{frame,owner:box});
  }
  async function read(box) {
    const {embed,html,path,words,height} = box.dataset,place = placeFor(box),disk = diskFor(place);
    if (embed === 'data') return {used:new Map(),weight:path.length,draw:box => put(box,create('img',{src:path,alt:words ?? 'Picture'}))};
    if (embed === 'file') return readFile(box.dataset,place,disk);
    const page = await readPage({blob:new Blob(['<meta charset="utf-8">',html]),disk,project:place.project});
    return {...page,draw(box) {
      box.classList.add('embed-page');
      show(box,box,[],page,{height,project:place.project});
    }};
  }
  async function isOld({used},box) {
    const {disk} = placeFor(box);
    for (const [path,stamp] of used) if (await disk?.stampOf(path).then(next => next !== stamp,() => false)) return true;
    return false;
  }
  /** What is known shows at once. A file that changed meanwhile comes after it. */
  async function draw(box) {
    const name = nameFor(box),known = drawings.get(name);
    if (known) {
      known.draw(box);
      if (!await isOld(known,box)) return;
    }
    const drawing = await read(box);
    if (drawing.used) drawings.set(name,drawing);
    drawing.draw(box);
  }

  return {
    /** Fills the places below this element. place: {machine, folder} of another chat, when the files are there. */
    paint(root,{isRunning = false,place} = {}) {
      // A frame that leaves the page loses its content. A form that comes back draws it again.
      for (const [box,{frame,owner}] of frames) if (!box.isConnected) {
        frame.close();
        frames.delete(box);
        near.observe(owner);
      }
      for (const box of root.querySelectorAll('.reply-embed')) {
        if (drawn.has(box)) continue;
        drawn.add(box);
        if (place && files?.diskOf) places.set(box,{disk:files.diskOf(place),project:() => place.folder});
        if (place) setPlace(box,() => place);
        if (box.dataset.open === undefined) {
          hold(box);
          if (files && box.isConnected && drawings.get(nameFor(box))) draw(box).catch(() => near.observe(box));
          else near.observe(box);
        }
        else box.append(create('span',{className:'embed-note',textContent:isRunning ? 'The agent writes a page here…' : 'The agent did not finish this page'}));
      }
    },
    /** The markup of a file in full, such as one that belongs to a question. */
    placeOf:path => placeOf('div',{embed:'file',path},steps.esc),
    /** The files are there only after the start of the chat. place: {disk, project(), diskOf({machine, folder})}. */
    connect(place) {
      files = place;
      setPlace(document.body,() => ({folder:place.project()}));
      for (const box of document.querySelectorAll('.reply-embed:empty')) {
        // The folder is a part of its name.
        names.delete(box);
        hold(box);
        near.unobserve(box);
        near.observe(box);
      }
    }
  };
};
