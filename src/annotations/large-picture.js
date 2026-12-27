// Comments and drawings on a picture of the chat, in its large preview (editor/image-viewer.js).
// Such a picture has no path, and its address is gone after a restart. So a mark brings the picture itself, as a snapshot does.
const createNotes = require('document-review/notes');
const fitPicture = require('fit-picture');

function read(blob) {
  return new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

module.exports = function createLargePicture({preview,feedback,snapshots,reviewPicture,reviewThread,Pop,composerIcon,toast}) {
  const toggle = document.createElement('button');
  toggle.className = 'comment-picture';
  toggle.hidden = true;
  toggle.title = 'Comment or draw on the picture';
  toggle.innerHTML = `${composerIcon('comment')} Comment`;
  preview.close.before(toggle);
  const root = document.createElement('div');
  root.className = 'review-frame';
  root.hidden = true;

  const docs = [];
  // The address of a picture in this window, and its document.
  const known = new Map();
  let doc,picture,commenting = false;

  // The message is behind the preview, so a quote closes it.
  const documents = {...feedback.documents,quote(...request) {
    preview.element.close();
    feedback.documents.quote(...request);
  }};
  // The first comment needs them. Most previews have none.
  let notes,drawing,stage;
  function begin() {
    if (notes) return;
    root.innerHTML = `<div class="review-head"><div class="review-bar">
      <button class="review-count" aria-expanded="false" title="Annotations">${composerIcon('prompt')}<span></span></button>
    </div></div>
    <div class="review-list" hidden aria-label="Annotations"></div>
    <div class="review-stage"></div>`;
    preview.element.append(root);
    const find = selector => root.querySelector(selector),counter = find('.review-count');
    stage = find('.review-stage');
    notes = createNotes({root,stage,counter,list:find('.review-list'),feedback:{...feedback,documents},reviewThread,Pop,
      isShown:() => preview.element.open && !root.hidden,
      shows:note => note.doc === doc,
      repaint:() => doc?.image.refresh(),
      prepare(note) {
        if (note.doc !== doc || !preview.element.open) {
          const {shot} = note.doc;
          known.set(shot.url,note.doc);
          preview.show([{url:shot.url,name:shot.name,canComment:true}]);
        }
        // A drawing without words has no popup.
        return !note.strokes;
      },
      bring:note => note.target.scrollIntoView({block:'nearest'})});
    drawing = snapshots.create({root,current:() => doc,before:counter,notes:() => notes});
  }

  function docOf(shot) {
    const found = docs.find(entry => entry.shot.url === shot.url);
    if (found) return found;
    begin();
    const page = document.createElement('div');
    Object.assign(page,{className:'review-page',tabIndex:0,hidden:true});
    page.setAttribute('aria-label',shot.name);
    stage.append(page);
    snapshots.load(shot);
    // Files can have a file with the same name.
    const entry = {name:`${shot.name} in the chat`,label:shot.name,page,shot,picture:shot.url,size:shot.size,answer:false};
    entry.image = reviewPicture(entry,{annotations:notes.annotations,show:notes.show,close:notes.close,refresh:notes.refresh,place:notes.thread.place,
      documents:notes.documents,isActive:element => notes.active()?.target === element,dismissed:notes.dismissed,tools:drawing.tools});
    docs.push(entry);
    return entry;
  }
  async function load({url,name}) {
    if (known.has(url)) return known.get(url);
    const data = await read(await fitPicture(await (await fetch(url)).blob())),image = new Image();
    image.src = data;
    await image.decode();
    const entry = docOf({id:crypto.randomUUID(),whole:true,name,url:data,size:{width:image.naturalWidth,height:image.naturalHeight}});
    known.set(url,entry);
    return entry;
  }
  const isMarked = entry => notes.annotations.some(note => note.doc === entry);

  function lay(entry) {
    notes?.close();
    doc = entry;
    for (const {page} of docs) page.hidden = page !== doc?.page;
    root.hidden = !doc;
    preview.stage.hidden = !!doc;
    toggle.setAttribute('aria-pressed',String(!!doc));
    if (!doc) return;
    drawing.show();
    notes.refresh();
    doc.page.focus({preventScroll:true});
  }
  // The comments of a picture show at once. Without them the user sees the plain picture first.
  async function look() {
    const own = picture;
    if (!own?.canComment) return lay();
    if (known.has(own.url)) return lay(commenting || isMarked(known.get(own.url)) ? known.get(own.url) : null);
    if (!commenting) lay();
    if (!commenting && !docs.length) return;
    try {
      const entry = await load(own);
      if (picture === own && (commenting || isMarked(entry))) lay(entry);
    } catch (error) {
      if (picture !== own) return;
      lay();
      if (commenting) toast(`This picture cannot take comments: ${error.message}`);
    }
  }
  toggle.onclick = () => {
    commenting = !doc;
    if (commenting) look();
    else lay();
  };
  preview.follow(next => {
    picture = next;
    if (!next) commenting = false;
    toggle.hidden = !next?.canComment;
    look();
  });

  for (const mark of documents.entries()) {
    const shot = mark.anchor?.shot;
    if (!shot?.whole) continue;
    const {image} = docOf(shot);
    notes.annotations.push(image.restore(mark));
  }
  notes?.refresh();
  return {has:mark => !!notes?.has(mark),sync:() => notes?.sync(),reveal:mark => notes.reveal(mark),picture:() => null};
};
