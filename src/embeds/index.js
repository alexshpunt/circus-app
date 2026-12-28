// Files and pages in the answers of the agent and in its questions. markup.js leaves an empty place for each of them, and
// here it gets its content when it comes near the screen.
const {formatOf,sizeText} = require('files/formats');
const {placeOf} = require('embeds/markup');
const drawPage = require('embeds/page');
const pathFrom = require('links/path');
const {setPlace} = require('links/where');
const NEAR = '900px';
const RANGE = /^(.*\.\w+):(\d+)(?:-(\d+))?(?::\d+)?$/;
// The rest of a long file is one press away in Files.
const MOST_LINES = 400;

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
  let files;

  const near = new IntersectionObserver(entries => {
    for (const {target,isIntersecting} of entries) if (isIntersecting && files) {
      near.unobserve(target);
      draw(target).catch(error => changed(() => target.replaceChildren(create('span',{className:'embed-note',textContent:error.message}))));
    }
  },{rootMargin:NEAR});

  /** The way to the file. A press and the right button work as on each link to a file (links/files.js). */
  function linkTo(path,...more) {
    const link = create('a',{textContent:path.split('/').at(-1)});
    link.setAttribute('href',path.split('/').map(encodeURIComponent).join('/').replaceAll('%3A',':'));
    return create('span',{className:'embed-head'},link,...more);
  }
  const small = text => create('small',{textContent:text});

  async function drawFile(box,{path:named,words,width,height}) {
    const {disk,project} = places.get(box) ?? files,name = named.replace(/^\.\//,'');
    if (!disk) return [create('span',{className:'embed-note',textContent:`${words || name} is not in this sample`})];
    let [,path = name,first,last = first] = RANGE.exec(name) ?? [];
    let found = await disk.find(path);
    if (!found && first) [found,path,first] = [await disk.find(name),name];
    if (!found) return [create('span',{className:'embed-note',textContent:`No file ${name}`})];
    if (found.folder) return [linkTo(name)];
    const format = formatOf(path);
    if (format?.kind === 'html' && !first) {
      const page = create('div',{className:'embed-page'});
      changed(() => box.replaceChildren(linkTo(name),page));
      // The files of the page are named as in the project.
      await show(page,box,{name:pathFrom('x',found.path,project()),blob:await disk.blob(found.path),height,disk,project});
      return;
    }
    if (format && format.kind !== 'html') {
      const {blob} = await disk.load(found.path),url = URL.createObjectURL(blob);
      if (format.kind === 'picture') {
        const picture = create('img',{alt:words || path.split('/').at(-1),title:box.closest('a') ? '' : words ?? '',src:url});
        if (width) picture.style.width = width + 'px';
        await picture.decode().catch(() => {});
        return [picture];
      }
      const player = create(format.kind === 'film' ? 'video' : 'audio',{controls:true,preload:'metadata',src:url});
      player.setAttribute('aria-label',words || path);
      return [linkTo(name),player];
    }
    const {kind,text,size} = await disk.load(found.path);
    if (text === undefined) return [linkTo(name,small(sizeText(size)))];
    if (kind === 'markdown' && !first) return [linkTo(name),create('div',{className:'embed-text md',innerHTML:render(text),tabIndex:0})];
    const {rows} = steps.editDiff({path,after:text}),from = first ? first - 1 : 0;
    const shown = rows.slice(from,Math.min(first ? Number(last) : rows.length,from + MOST_LINES));
    return [linkTo(name,...words ? [small(words)] : []),create('div',{className:'embed-text code-rows',tabIndex:0,
      innerHTML:shown.map(row => steps.codeRow({...row,kind:'same',index:undefined})).join('')})];
  }
  async function show(box,owner,{name,blob,height,disk,project}) {
    if (name) setPlace(box,() => ({folder:project(),name}));
    const frame = await drawPage(box,{name,blob,height:Number(height),disk,project,fill,changed,open(href,outside) {
      const path = pathFrom(name || 'answer.html',href,project());
      if (path) openFile(path);
      else openLink(href,outside);
    }});
    if (frame) frames.set(box,{frame,owner});
  }
  async function draw(box) {
    const {embed,html,path,words,height} = box.dataset;
    if (embed === 'data') return changed(() => box.replaceChildren(create('img',{src:path,alt:words ?? 'Picture'})));
    if (embed === 'page') {
      box.classList.add('embed-page');
      return show(box,box,{blob:new Blob(['<meta charset="utf-8">',html]),height,...places.get(box) ?? files});
    }
    const parts = await drawFile(box,box.dataset);
    if (parts) changed(() => box.replaceChildren(...parts));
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
        if (box.dataset.open === undefined) near.observe(box);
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
        near.unobserve(box);
        near.observe(box);
      }
    }
  };
};
