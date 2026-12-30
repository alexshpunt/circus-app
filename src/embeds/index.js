// Files and pages in the answers of the agent and in its questions. markup.js leaves an empty place for each of them, and
// here it gets its content when it comes near the screen.
const {formatOf} = require('files/formats');
const {placeOf,RANGE} = require('embeds/markup');
const {createCache,createHeights,nameOf,withMemory} = require('embeds/memory');
const {readPage,drawPage} = require('embeds/page');
const {KINDS} = require('embeds/kinds');
const createInserts = require('embeds/insert');
const {create,linkTo} = createInserts;
const drawAttached = require('embeds/attached');
const pathFrom = require('links/path');
const {nameOf:lastName,folderOf,shown} = require('links/names');
const givenFiles = require('embeds/given');
const {setPlace} = require('links/where');
const NEAR = '900px';
// A smaller picture is a sign in the text, such as an icon, and has no room for a header.
const LEAST_WIDTH = 160;
const MOST_FILES = 60,MOST_LETTERS = 24_000_000;

/**
 * render: the Markdown of a file. steps: {editDiff, codeRow, esc}. openLink: opens a web address. openFile(name): in Files.
 * icon, give: Copy, see insert.js. fill(values): the values of a form go to the message field. changed(work): work changes the height of an answer.
 * contents, chat, room, commentIcon: for the comments, see comments.js.
 */
module.exports = function createEmbeds({render,steps,openLink,openFile,icon,give,fill,changed,...views}) {
  const insert = createInserts({icon,give,changed});
  const drawn = new WeakSet(),places = new WeakMap(),openers = new WeakMap(),frames = new Map();
  // drawings: what each place shows, {draw(box), used, weight}. contents: the files behind them.
  const drawings = createCache({most:MOST_LETTERS,weigh:({weight = 0}) => weight + 2000}),contents = createCache({most:MOST_FILES});
  const heights = createHeights(),names = new WeakMap(),disks = new WeakMap(),opened = new Set();
  const comments = require('embeds/comments')({...views,nameOf:nameFor,draw:box => {
    near.unobserve(box);
    return draw(box);
  }});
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
    for (const {target} of entries) if (target.isConnected && !target.style.minHeight && !target.matches('.is-open')) heights.set(nameFor(target),target.offsetHeight);
  });

  const near = new IntersectionObserver(entries => {
    for (const {target,isIntersecting} of entries) if (isIntersecting && files) {
      near.unobserve(target);
      draw(target).catch(error => put(target,note(error.message)));
    }
  // The chat scrolls by itself, and the first margin does not count there.
  },{rootMargin:NEAR,scrollMargin:NEAR});

  const note = text => create('span',{className:'embed-note',textContent:text});

  /** The next content of this place comes. */
  function empty(box) {
    comments.stop(box);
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
  /** An option of a question is a button, and a cell or a link has no room for buttons. A voice message has no file for the user.
   * The agent can also ask for a picture without a frame, see markup.js. */
  const isBare = (box,kind) => !!box.closest('.ask-row') || kind === 'sound' && !!box.closest('.bubble') || kind === 'picture' && (box.dataset.frame === 'none' || !!box.closest('a,td,th') || Number(box.dataset.width) < LEAST_WIDTH);

  /** kind: one of KINDS. facts: what it draws, see kinds.js. */
  function drawingOf(kind,facts,used) {
    const {name,path,first,found,words,place,given} = facts,content = KINDS[kind](facts),{view} = content;
    const base = path && lastName(path),folder = path && !given ? shown(folderOf(path)) : '';
    // Files cannot open a file that lies nowhere.
    const file = !given && found;
    return {used,weight:content.weight,draw(box) {
      let update = () => {},cover;
      const shown = view?.(box,() => update()),known = nameFor(box);
      // Not in the data: patch.js compares them with those of the text.
      box.classList.add('embed-' + kind);
      box.classList.toggle('framed',!isBare(box,kind));
      if (isBare(box,kind)) put(box,shown?.element ?? note(words || name));
      else {
        const made = insert({...content,path:given ? undefined : path,line:first,name:given ? base : words || content.name,note:path && words !== base && words || folder,
          view:shown,file:file && !found.folder && {path:found.path,facts:{...found,line:first && Number(first)},source:/markdown|code|page/.test(kind)},
          openWith:given ? undefined : place.openWith?.(),isOpen:opened.has(known),onOpen:isOpen => isOpen ? opened.add(known) : opened.delete(known)});
        update = made.update;
        put(box,...made.parts);
        update();
        cover = comments.start(box,{kind,file:file?.path,folder:place.project(),isOwn:place === files,title:words || content.name || given && base || name,rows:content.rows,
          moves:kind === 'film' || /\.gif$/i.test(found?.path),before:made.last});
      }
      shown?.start?.(cover);
    }};
  }

  /** Reads what a place shows: {draw(box), used, weight}. used: the files behind it with their stamps. */
  async function readFile({path:named,words,frame,width,height,attached},place,disk) {
    const name = named.replace(/^\.\//,'');
    const only = text => ({draw:box => put(box,note(text)),used:null});
    if (!disk) return only(`${words || name} is not in this sample`);
    let [,path = name,first,last = first] = RANGE.exec(name) ?? [];
    let found = await disk.find(path);
    if (!found && first) [found,path,first] = [await disk.find(name),name];
    if (!found) return only(`No file ${name}`);
    const facts = {name,path,words,frame,found,place,first,last,width,height,steps,render,startPage:(...args) => startPage(place,...args)};
    if (found.folder) return drawingOf('folder',facts,null);
    const used = new Map([[found.path,await disk.stampOf(found.path)]]);
    if (attached) return readAttached(found,formatOf(path)?.kind,disk,used);
    return readContent(facts,disk,used);
  }
  /** A file that the agent gave without a path. It never changes, so `used` has only the files of its page. */
  async function readGiven({path,words},place) {
    const {disk} = givenFiles,found = await disk.find(path);
    if (!found) return {draw:box => put(box,note(words || path)),used:null};
    return readContent({name:path,path,words,found,place,steps,render,startPage:(...args) => startPage(place,...args),
      given:{address:() => givenFiles.addressOf(path)}},disk,new Map());
  }
  /** What a file shows, see KINDS. disk: where the file is. */
  async function readContent(facts,disk,used) {
    const {path,found,first,place,given} = facts,{project} = place,format = formatOf(path);
    if (format?.kind === 'html' && !first) {
      // The files of the page are named as in the project.
      const own = given ? undefined : pathFrom('x',found.path,project()),page = await readPage({name:own,blob:await disk.blob(found.path),disk:diskFor(place),project});
      return drawingOf('page',{...facts,page:{...page,name:own},source:() => disk.blob(found.path).then(blob => blob.text())},new Map([...used,...page.used]));
    }
    if (format && format.kind !== 'html') {
      const {blob} = await disk.load(found.path),url = URL.createObjectURL(blob);
      const picture = format.kind === 'picture' && await readPicture(url);
      return drawingOf(KINDS[format.kind] ? format.kind : 'unknown',{...facts,url,picture,size:blob.size},used);
    }
    const {kind,text,size,cut} = await disk.load(found.path);
    if (text === undefined) return drawingOf('unknown',{...facts,size},used);
    // The page shows only the start of a very long text, but Copy gives all of it.
    const all = () => cut ? disk.blob(found.path).then(blob => blob.text()) : text;
    return drawingOf(kind === 'markdown' && !first ? 'markdown' : 'code',{...facts,text,all},used);
  }
  /** A file of the user. One that cannot show still has its name. */
  async function readAttached({path,size},kind,disk,used) {
    const blob = ['picture','film','sound'].includes(kind) && await disk.load(path).then(({blob}) => blob,() => {}),url = blob && URL.createObjectURL(blob);
    const picture = url && kind === 'picture' && await readPicture(url);
    return {used,draw(box) {
      box.classList.add('attached');
      put(box,drawAttached({path,kind,url,size,picture:picture?.naturalWidth && picture,link:linkTo(path),esc:steps.esc}));
    }};
  }
  async function readPicture(src) {
    const picture = create('img',{src,decoding:'sync'});
    await picture.decode().catch(() => {});
    return picture;
  }
  /** The frame of a page, inside of its place. */
  function startPage({project},box,inside,page,{height,isOpen,onCut,comments:cover = comments.start(box,{kind:'page',title:'Page'})}) {
    const {name} = page,known = nameFor(box) + ' page';
    if (name) setPlace(inside,() => ({folder:project(),name}));
    const frame = drawPage(inside,page,{name,comments:cover,height:Number(height),likely:heights.get(known),isOpen,onCut,fill,changed,
      sized(pixels,isOpen) {
        if (!isOpen) heights.set(known,pixels);
      },
      open(href,outside) {
        const path = pathFrom(name || 'answer.html',href,project());
        if (path) (openers.get(box) ?? openFile)(path);
        else openLink(href,outside);
      }});
    frames.set(inside,{frame,owner:box});
    return frame;
  }
  async function read(box) {
    const {embed,html,path,words,frame,height} = box.dataset,place = placeFor(box),disk = diskFor(place);
    if (embed === 'data') return drawingOf('picture',{name:words ?? 'Picture',words:words ?? 'Picture',frame,place,picture:await readPicture(path)},new Map());
    if (embed === 'given') return readGiven(box.dataset,place);
    if (embed === 'file') return readFile(box.dataset,place,disk);
    const page = await readPage({isPart:true,blob:new Blob(['<meta charset="utf-8">',html]),disk,project:place.project});
    return drawingOf('page',{page,height,place,source:() => html,startPage:(...args) => startPage(place,...args)},page.used);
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
    /** The comments of all places, as one view. */
    review:comments.review,
    /**
     * Fills the places below this element. place: {machine, folder} of another chat, when the files are there.
     * openFile(name): where a link in a page opens a file, by default in Files.
     */
    paint(root,{isRunning = false,place,openFile} = {}) {
      // A frame that leaves the page loses its content. A form that comes back draws it again.
      for (const [box,{frame,owner}] of frames) if (!box.isConnected) {
        frame.close();
        frames.delete(box);
        near.observe(owner);
      }
      for (const box of comments.gone()) {
        comments.stop(box);
        near.observe(box);
      }
      for (const box of root.querySelectorAll('.reply-embed')) {
        if (drawn.has(box)) continue;
        drawn.add(box);
        if (place && files?.diskOf) places.set(box,{disk:files.diskOf(place),project:() => place.folder,openWith:() => files.openWithOf(place)});
        if (place) setPlace(box,() => place);
        if (openFile) openers.set(box,openFile);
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
    /** The files are there only after the start of the chat. place: {disk, project(), openWith()} with diskOf
     * and openWithOf for {machine, folder} of another chat. viewers: see files/viewer.js. */
    connect(place) {
      files = place;
      comments.connect(place.disk && place.viewers);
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
