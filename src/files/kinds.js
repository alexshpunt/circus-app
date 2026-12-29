// How each kind of file looks in a viewer (viewer.js). A kind has to draw. It can also set doc.places, see
// contents/places.js, and doc.goTo(line). Without places, the text of the page can be selected, and the pen works over all of it.
const {sizeText} = require('files/formats');
const {wholePage,showPage} = require('files/html');
const lineOf = require('links/line');
const pathFrom = require('links/path');

const kindOf = ({kind,path,pages,sheet,picture,film,sound,model,source}) => kind ? kind : pages ? 'pages' : sheet ? 'sheet' : picture || film ? 'picture' :
  sound ? 'sound' : model ? 'model' : source ? 'page' : /\.(md|markdown)$/i.test(path) ? 'markdown' : 'text';

// The path of a file that a document names.
const {setPlace} = require('links/where');
const pathIn = ({name,file},href) => pathFrom(name,href,file.facts?.project);

/**
 * viewer: {notes, drawing, passages, review} of contents/index.js, open(doc), docAt(name) and changed(doc).
 * place, openFile: see create() in viewer.js. render: the Markdown of a file. drawAnswer: a text of an agent, see embeds/answer.js.
 * unknown(doc, open): says what a file without a view is. added(path): the kind of an extension for this file.
 */
module.exports = function createKinds({viewer,unknown,added,disk,place,openFile,players:playersOf,steps,render,drawAnswer,reviewPicture,openWith,openLink}) {
  const {notes,drawing} = viewer,{esc} = steps;
  const {watch,isPicking,pick} = viewer.passages;
  const players = playersOf(drawing.tools.history);
  const play = kind => doc => {
    doc[kind] = doc.file[kind];
    doc.image = players[kind](doc,viewer.review);
  };
  // The page of a text stays the same after a change, so it listens only once.
  const listening = new WeakSet();
  function listen(doc,also) {
    if (listening.has(doc.page)) return;
    listening.add(doc.page);
    watch(doc);
    also?.();
  }

  // A picture of the web stays a name, so an open file calls no server.
  const imageOf = doc => (href,words) => {
    const path = pathIn(doc,href);
    return path ? `<img alt="${esc(words)}" data-path="${esc(path)}">` : esc(words);
  };
  async function showPictures(doc) {
    for (const image of doc.page.querySelectorAll('img[data-path]')) {
      // A newer content took the place of this one.
      if (!image.isConnected) return;
      const {path} = image.dataset;
      // The text shows a picture that changed, although its own file is the same.
      (doc.file.used ??= new Map()).set(path,await disk.stampOf(path).catch(() => null));
      const got = await disk.load(path,{stopped:() => !image.isConnected}).catch(() => null);
      if (!got?.blob) continue;
      image.src = URL.createObjectURL(got.blob);
      (doc.file.pictures ??= []).push(image.src);
    }
  }

  const kinds = {
    // The agent gives the page ready.
    page:watch,
    sound:play('sound'),
    model:play('model'),
    text:doc => require('files/text')(doc,{...steps,notes}),
    markdown(doc) {
      doc.page.innerHTML = `<div class="md">${render(doc.file.text,disk && imageOf(doc))}</div>`;
      if (disk) showPictures(doc);
      setPlace(doc.page,() => ({folder:doc.file.facts?.project,name:doc.name}));
      // The last block that starts at the line or before it. A paragraph has no lines of its own on the screen.
      doc.goTo = line => {
        const block = [...doc.page.querySelectorAll('[data-line]')].findLast(block => block.dataset.line <= line);
        if (block) require('files/show-line')(block);
      };
      // A link to a file of the project opens it here.
      listen(doc,() => doc.page.addEventListener('click',event => {
        const href = event.target.closest('a')?.getAttribute('href');
        if (!href) return;
        const {path:address,line} = lineOf(href),path = pathIn(doc,address);
        const next = path && viewer.docAt(path);
        if (!next || event.defaultPrevented) return;
        event.preventDefault();
        viewer.open(next,{line});
      }));
    },
    answer(doc) {
      const reply = document.createElement('div');
      reply.className = 'reply md';
      reply.append(drawAnswer(doc.file.text,{place,open:openFile ?? (({path,line}) => {
        const next = viewer.docAt(path);
        if (next) viewer.open(next,{line});
      })}));
      doc.page.classList.add('answer-page');
      doc.page.replaceChildren(reply);
      listen(doc);
    },
    async html(doc) {
      doc.live ??= showPage(doc,{
        notes:() => notes,drawing:() => drawing,isPicking,stopPicking:() => pick(false),
        changed:() => viewer.changed(doc),
        lost(note) {
          if (note === notes.active()) notes.showGone(note);
        },
        follow(href,outside) {
          const path = pathIn(doc,href);
          if (path) viewer.open(viewer.docAt(path));
          else openLink(href,outside);
        }
      });
      setPlace(doc.page,() => ({folder:doc.file.facts?.project,name:doc.name}));
      await doc.live.load(doc.file.html);
    },
    unknown(doc) {
      unknown(doc,(anchor,file) => openWith.menu({anchor},openWith.targetOf(file)));
      listen(doc);
    },
    pages(doc) {
      require('files/pages')(doc,esc);
      watch(doc);
    },
    sheet:doc => require('files/sheet')(doc,{notes,esc}),
    picture(doc) {
      Object.assign(doc,{picture:doc.file.picture,film:doc.file.film,hasPen:true});
      doc.image = reviewPicture(doc,{...viewer.review,tools:drawing.tools});
    },
    async added(doc) {
      const {parts,draw,picks} = added(doc.name),box = document.createElement('div');
      doc.parts = parts;
      doc.page.replaceChildren(box);
      listen(doc);
      const drawn = await draw(box,{path:doc.name,blob:doc.file.blob,...picks === false && {review:{...viewer.review,doc}}});
      if (drawn) Object.assign(doc,{places:drawn.places,image:drawn});
    }
  };
  kinds.problem = kinds.unknown;

  // Makes the content ready for its view. What the browser cannot show is an unknown file.
  async function prepare(file) {
    const {kind,blob} = file;
    if (!blob || kind === 'added') return;
    try {
      if (kind === 'html') return void Object.assign(file,await wholePage(file.path,blob,{read:disk.blob,stampOf:disk.stampOf,
        pathOf:(from,href) => pathFrom(from,href,file.facts.project)}));
      if (kind === 'sound') file.sound = await require('files/sound')(blob);
      else file.film = kind === 'film' ? await require('files/film').openVideo(blob) : await require('files/film').openMoving(file.path,blob);
      if (kind !== 'picture' || file.film) return;
      const picture = new Image();
      picture.src = file.picture = URL.createObjectURL(blob);
      await picture.decode();
    } catch (error) {
      console.warn(`Cannot show ${file.path}:`,error);
      file.kind = 'unknown';
    }
  }

  /** Draws a file of the disk after prepare(). `old` has the picture, the film and the marks of its earlier content. */
  async function draw(doc,old) {
    const {file} = doc;
    const kind = file.film ? 'picture' : file.kind;
    // A picture keeps its marks and their history. Another view of marks starts with a new page.
    if (old.image && kind === 'picture' && !file.film && !old.film) {
      doc.kind = kind;
      Object.assign(doc,{picture:file.picture});
      return old.image.renew(file.picture);
    }
    // The content of an extension with marks of its own shows the change itself.
    if (old.image && kind === 'added' && doc.kind === kind) return;
    if (doc.live && kind !== 'html') {
      doc.live.close();
      delete doc.live;
    }
    if (old.image || kind === 'picture' || kind === 'sound') {
      old.image?.player?.pause();
      const page = document.createElement('div');
      Object.assign(page,{className:'review-page',tabIndex:0,hidden:doc.page.hidden});
      page.setAttribute('aria-label',doc.name);
      doc.page.replaceWith(page);
      doc.page = page;
      for (const key of ['image','film','sound','picture']) delete doc[key];
    }
    doc.page.classList.remove('diff-page','text-page');
    for (const key of ['goTo','diff','parts','hasPen']) delete doc[key];
    // The page of an HTML file stays, and its places with it.
    if (!doc.live) delete doc.places;
    doc.kind = kind;
    doc.shots = drawing;
    const top = doc.page.scrollTop;
    const drawn = kinds[doc.kind](doc);
    doc.page.scrollTop = top;
    // A long text is not whole yet. The user can already scroll in it.
    const reached = doc.page.scrollTop;
    await drawn;
    if (doc.page.scrollTop === reached) doc.page.scrollTop = top;
  }
  /** Draws a file of the sample project. Its content is already here. */
  function drawSample(doc) {
    doc.kind = added(doc.name) ? 'added' : kindOf(doc.file);
    doc.shots = drawing;
    kinds[doc.kind](doc);
  }
  function showCut({page,file}) {
    const note = document.createElement('p');
    note.className = 'file-cut';
    note.textContent = `This is the start of the file. All of it is ${sizeText(file.size)}.`;
    page.append(note);
  }
  return {prepare,draw,drawSample,showCut,canPick:doc => !!doc && added(doc.name)?.picks !== false && ['markdown','answer','pages','page','html','unknown','added'].includes(doc.kind)};
};
