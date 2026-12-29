// Shows files with comments, one at a time. Files uses it next to its tree, and an extension in a view of its own.
// Code and text get comments on lines and words, documents on their text and parts, sheets on cells. Pictures and films
// have tools for drawing, sounds and models their players. See kinds.js.
const createKinds = require('files/kinds');

// How often a viewer looks for changes of what it shows. The agent, the user and other programs can change it.
const LOOK_MS = 2000;

/**
 * `disk` has the files of a real chat (files/disk.js). Without it a viewer shows only the files that it gets.
 * diskOf({machine, folder}): the files of another place.
 */
module.exports = function createViewers({disk:ownDisk,diskOf,contents,steps,openWith,...services}) {
  const {fileName,esc} = steps;
  // Changes, Files and the tabs of extensions share these. The app can have no Changes, so they come from here.
  document.head.append(Object.assign(document.createElement('style'),{textContent:require('changes/styles') + require('files/tree-styles')}));
  const viewers = [];
  // Files. It keeps the comments of the message that no other viewer has.
  let home;
  // What extensions add: [{matches(path), draw(box, file), parts}].
  const kinds = [];
  const added = path => kinds.find(kind => kind.matches(path));

  /** The elements that a viewer needs. `more` stands at the start of its bar. */
  const markup = (more = '',beside = '') => `<div class="review-head"><div class="review-bar">${more}</div></div>
  <div class="changes-view">${beside}<div class="review-stage"></div></div>`;

  /**
   * root: has the elements of markup(). into, beside: where the comments go, by default into the message, see contents/index.js.
   * isShown(): the user can see the viewer. bring(): makes it visible. changed(file): another file, or new content.
   * place: {machine, folder} of the files, by default those of this chat. openFile({path, line}): shows a file that a text
   * of addText() names, by default in this viewer. counted(): the comments changed. looked(): runs with each look at the disk.
   * restore(): puts back the comments that the viewer does not find itself. comments: more for contents.add(), see contents/index.js.
   */
  function create({root,into,beside,isShown,bring = () => {},changed = () => {},counted = () => {},looked = () => {},restore = () => {},place,openFile,comments:more = {},isHome = false}) {
    const disk = place && diskOf ? diskOf(place) : ownDisk;
    const find = selector => root.querySelector(selector);
    const stage = find('.review-stage');
    const docs = [];
    // The document that the user sees.
    let doc;

    function addDoc(file) {
      const page = file.page || document.createElement('div');
      page.className = 'review-page';
      page.tabIndex = 0;
      page.hidden = true;
      page.setAttribute('aria-label',file.path);
      const entry = {name:file.path,label:fileName(file.path),file,page,disk:file.disk,source:file.text || file.source || '',scope:'Start',places:file.places,parts:file.parts,
        placeOf:scope => scope === fileName(file.path) ? scope : `${fileName(file.path)} · ${scope}`,
        // An agent answers in the chat, not next to a file.
        ...(disk && {answer:false})};
      docs.push(entry);
      if (disk) stage.append(page);
      return entry;
    }
    // The files of the disk get a document when they open.
    const diskFiles = new Map();
    function fileAt(path) {
      if (!diskFiles.has(path)) diskFiles.set(path,{path,disk:true});
      return diskFiles.get(path);
    }
    /** A text of an agent that is in no file, such as a message. It looks as in the chat. */
    function addText(name,text) {
      addDoc({path:name,text,kind:'answer'}).isText = true;
    }
    const docOf = file => docs.find(entry => entry.file === file) ?? addDoc(file);
    const docAt = name => docs.find(entry => entry.name === name) ?? (disk && docOf(fileAt(name)));
    // The file of a note, also of one on a picture of the file.
    const fileOf = note => note.doc.host || note.doc;

    const comments = contents.add({...more,root,stage,into,beside,isShown,current:() => doc,docs:() => docs,
      canPick:entry => canPick(entry),picked:value => doc?.live?.pick(value),
      isReady:() => !doc?.live || doc.live.isReady(),
      shows:note => fileOf(note) === doc && (doc.places?.shows?.(note) ?? true),
      repaint() {
        doc?.image?.refresh();
        doc?.live?.share();
        counted();
      },
      changed() {
        for (const {image,live} of docs) {
          image?.refresh();
          live?.share();
        }
        restore();
        refreshHead();
        refresh();
        counted();
        look();
      },
      open(note) {
        if (fileOf(note) !== doc || !isShown()) open(fileOf(note));
        // The comment has its place only after the file is here.
        if (note.waiting) {
          const {mark} = note;
          content.load(doc).then(() => reveal(mark));
          return false;
        }
      }});
    const {notes,drawing,passages} = comments,{annotations,documents,show,close,refresh} = notes;
    function reveal(mark) {
      const note = annotations.find(entry => entry.mark === mark);
      if (note && !note.waiting) show(note,true);
    }

    const {prepare,draw,drawSample,showCut,canPick} = createKinds({...services,disk,place,openFile,steps,openWith,added,
      unknown:(...request) => content.unknown(...request),
      viewer:{notes,drawing,passages,review:comments.review,open,docAt,changed:entry => {if (entry === doc) refreshHead()}}});
    const content = disk ? require('files/content')({disk,prepare,draw,notes,esc,fileName,
      formatOf:path => added(path) && {kind:'added'},
      shown:entry => entry === doc && isShown(),
      done(entry) {
        if (entry === doc) {
          refreshHead();
          if (entry.file.cut) showCut(entry);
        }
        refresh();
      }}) : undefined;
    function refreshHead() {
      changed(doc);
      comments.show();
    }
    // A file is drawn when it opens for the first time.
    function ready(entry) {
      if (entry.kind) return entry;
      stage.append(entry.page);
      drawSample(entry);
      return entry;
    }

    /** `line` is a line of a text. */
    function open(next,{line} = {}) {
      if (doc !== next) {
        close();
        passages.pick(false);
        doc?.image?.player?.pause();
        doc = disk && !next.isText ? next : ready(next);
        for (const entry of docs) entry.page.hidden = entry !== doc;
      }
      bring(doc);
      refreshHead();
      refresh();
      if (disk && !doc.isText) content.load(doc).then(() => arrive(next,line));
      else arrive(next,line);
    }
    function arrive(next,line) {
      if (doc !== next) return;
      if (disk) take(doc,true);
      if (line) next.goTo?.(line);
      // The keys of a player work at once.
      if (doc.image?.player) doc.page.focus({preventScroll:true});
      look();
    }

    // The comments of a file are in the viewer that shows it last. What the user writes stays where it is.
    function release(mark) {
      const note = annotations.find(entry => entry.mark === mark);
      if (note === notes.active() || note.quoted || note.messages.length || note.text && note.text !== mark.comment) return false;
      note.row?.remove();
      annotations.splice(annotations.indexOf(note),1);
      refresh();
      return true;
    }
    /** isFirst: the user has just opened the file here. Else a viewer that shows it too keeps its comments. */
    function take(entry,isFirst) {
      for (const mark of documents.entries()) {
        if (!mark.disk && !entry.isText || mark.artifact !== entry.name || notes.has(mark)) continue;
        const other = viewers.find(viewer => viewer.has(mark));
        if (!other || (isFirst || !other.isShowing(entry.name)) && other.release(mark)) content.wait(entry,mark);
      }
    }
    // A comment from an earlier start, or from a viewer that is gone.
    function keep(mark) {
      const text = docs.find(entry => entry.isText && entry.name === mark.artifact);
      if (!disk || !text && !mark.disk) return;
      const entry = text ? ready(text) : docAt(mark.artifact),{shot} = mark.anchor;
      content.wait(entry,mark);
      // The message takes the picture of a mark at once, so it has to be here.
      if (!text && !mark.sent && !shot && mark.picture) content.load(entry);
    }

    // The viewer follows the disk while the user sees it.
    let looking = false;
    async function look() {
      if (!disk || looking || !isShown() || document.hidden) return;
      looking = true;
      try {
        if (doc) {
          take(doc);
          if (!doc.isText) await (doc.kind ? content.renew(doc) : content.load(doc));
        }
        await looked();
      } finally {
        looking = false;
      }
    }
    const timer = disk && setInterval(look,LOOK_MS);

    root.addEventListener('keydown',event => doc?.image?.player?.keydown(event));
    // A hidden viewer has no size.
    let shown = false;
    const sizes = new ResizeObserver(() => {
      if (shown === isShown()) return;
      shown = !shown;
      if (shown) {
        if (disk && doc) take(doc,true);
        return void look();
      }
      doc?.image?.player?.pause();
      close();
      passages.pick(false);
    });
    sizes.observe(root);

    const viewer = {
      root,notes,drawing,docs,addDoc,addText,
      /** A comment or a drawing is open, so it takes Esc first. */
      isBusy:comments.isBusy,
      docOf,docAt,fileAt,fileOf,ready,open,refreshHead,keep,release,look,
      current:() => doc,isShowing:name => doc?.name === name && isShown(),
      has:notes.has,sync:notes.sync,
      /** Shows a comment, also one that another viewer has. */
      reveal(mark) {
        if (!notes.has(mark) && mark.disk) take(docAt(mark.artifact),true);
        notes.reveal(mark);
      },
      picture(marks) {
        const [mark] = marks,entry = docs.find(({name}) => name === mark.artifact);
        // A quote in the message has no comment here, but its mark has all that the picture needs.
        const isElsewhere = !notes.has(mark) && viewers.some(viewer => viewer.has(mark));
        const picture = !isElsewhere && entry?.places?.picture?.(marks);
        return picture && {...picture,name:fileName(picture.name)};
      },
      /**
       * Resolves when the message can take the pictures of these comments. The file of one that no view opened since the
       * start loads for it.
       */
      loadPictures:marks => Promise.all(marks.filter(mark => mark.disk && mark.picture && !mark.anchor.shot).map(mark => {
        if (!viewers.some(other => other.has(mark))) keep(mark);
        return viewers.find(other => other.has(mark))?.load(mark.artifact);
      })),
      async load(name) {
        const entry = docAt(name);
        await content?.load(entry);
        // The drawing of a picture uses its element in the page.
        await Promise.all([...entry.page.querySelectorAll('img')].map(image => image.decode().catch(() => {})));
      },
      stale(matches) {
        for (const entry of docs) if (entry.kind && matches(entry.name)) entry.stale = true;
        look();
      },
      close() {
        clearInterval(timer);
        sizes.disconnect();
        doc?.image?.player?.pause();
        close();
        content?.close(docs);
        comments.remove();
        viewers.splice(viewers.indexOf(viewer),1);
        // Comments for the message stay in the draft, and Files can show them.
        const inMessage = home?.notes.documents.entries() ?? [];
        for (const {mark} of annotations) if (inMessage.includes(mark)) home.keep(mark);
      }
    };
    viewers.push(viewer);
    if (isHome) home = viewer;
    // Files does this itself, when its tree is there.
    else refreshHead();
    return viewer;
  }

  return {
    markup,create,
    /** The viewers of extensions, as places that can show a comment. */
    reviews:() => viewers.filter(viewer => viewer !== home),
    /** Adds a kind of file. Returns a function that takes it away. Open files of the kind draw again. */
    addKind(kind) {
      const {matches} = kind;
      kinds.unshift(kind);
      const redraw = () => {for (const viewer of viewers) viewer.stale(matches)};
      redraw();
      return () => {
        kinds.splice(kinds.indexOf(kind),1);
        redraw();
      };
    }
  };
};
