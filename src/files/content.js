// The content of a file from the disk: it comes when the file opens, and again when the file changes.
// The comments of the file wait in the list meanwhile. Then each one finds its place again.
const {inPage} = require('files/again');
const {sizeText} = require('files/formats');
// A short wait shows nothing, so the panel does not flicker.
const PATIENCE_MS = 300;

const isWaiting = note => !!note.waiting;
/** Gives back what the browser holds for the content of a file. */
function discard({film,picture,pictures = []}) {
  film?.close();
  for (const url of [picture,...pictures]) if (url) URL.revokeObjectURL(url);
}

/**
 * `prepare(file)` makes the content ready for its view, and `draw(entry)` draws it. `shown(entry)` says that the panel
 * needs this file now. `done(entry)` runs after each drawing. `formatOf(path)` is the format of a kind that an extension
 * added.
 */
module.exports = function createContent({disk,prepare,draw,notes,shown,done,formatOf,documentMark,restoreDocumentNote,esc,fileName}) {
  const {annotations,documents} = notes;
  let isClosed = false;
  const fileOf = note => note.doc.host || note.doc;
  const notesOf = entry => annotations.filter(note => fileOf(note) === entry);
  const hasOpenComment = entry => !!notes.active() && fileOf(notes.active()) === entry;

  function message(entry,html) {
    entry.page.innerHTML = `<div class="file-message">${html}</div>`;
  }
  /** A comment from the draft or from a message. It gets its place at once, or when its file is here. */
  function wait(entry,mark) {
    const note = {doc:entry,mark,waiting:true,quote:mark.quote,scope:mark.scope,passage:mark.passage,pin:!!mark.anchor.number,target:entry.page,
      source:entry.placeOf(mark.scope),messages:[],text:mark.sent ? '' : mark.comment};
    annotations.push(note);
    if (!entry.kind || entry.loading) return;
    settle(entry,[[note,mark]]);
    done(entry);
  }

  function find(entry,mark,note) {
    if (entry.live) return entry.live.restore(entry,mark,note);
    if (mark.anchor.shot) return entry.shots.restore(entry,mark);
    if (entry.image) return mark.anchor.target || mark.anchor.rows ? null : entry.image.restore(mark);
    if (entry.restore) return mark.anchor.rows && entry.restore(mark);
    return mark.anchor.target ? inPage(entry,mark,restoreDocumentNote) : null;
  }
  // The message names the place of a comment, so a comment that waits for it follows its text.
  function follow(note) {
    if (!note.mark || note.mark.sent) return;
    const {scope,anchor} = documentMark(note);
    if (scope === note.mark.scope && JSON.stringify(anchor) === JSON.stringify(note.mark.anchor)) return;
    Object.assign(note.mark,{scope,anchor});
    documents.commit(note.mark);
  }
  // A comment on lines or text is a plain object. A pin has buttons of its own, which know only the new one.
  function settle(entry,held) {
    for (const [note,mark] of held) {
      const place = find(entry,mark,note);
      if (!place || place.lost) {
        Object.assign(note,{waiting:false,lost:mark.anchor,code:mark.code,range:null,rows:null,target:entry.page});
        continue;
      }
      const {messages,text,mark:_,row,...found} = place;
      if (!place.pin && !place.strokes) {
        Object.assign(note,{waiting:false,lost:null,range:null},found);
        follow(note);
        continue;
      }
      Object.assign(place,{mark:note.mark,text:note.text,messages:note.messages,quoted:note.quoted,attachments:note.attachments});
      note.row?.remove();
      annotations.splice(annotations.indexOf(note),1,place);
    }
  }

  async function read(entry,again) {
    const slow = setTimeout(() => {if (!again) message(entry,'<p role="status">Loading…</p>')},PATIENCE_MS);
    let facts,got;
    try {
      facts = await disk.find(entry.name);
      if (!facts) throw new Error('This file is no longer there');
      got = await disk.load(entry.name,{
        format:formatOf(entry.name),
        stopped:() => !shown(entry) && !notesOf(entry).some(({mark}) => mark && !mark.sent),
        progress(here,all) {
          const line = entry.page.querySelector('.file-message [role=status]');
          if (line) line.textContent = `Loading… ${sizeText(here)} of ${sizeText(all)}`;
        }
      });
    } catch (error) {
      got = {kind:'problem',problem:error.message};
    }
    // The user went to another file. This one starts over when it opens.
    if (!got) return clearTimeout(slow);
    Object.assign(got,{path:entry.name,facts});
    await prepare(got);
    clearTimeout(slow);
    // The new content must not take a comment that the user began meanwhile.
    if (isClosed || again && hasOpenComment(entry)) {
      discard(got);
      entry.stale = true;
      return;
    }
    await put(entry,got);
  }
  async function put(entry,got) {
    // The marks know their places only in the old content.
    const held = notesOf(entry).filter(note => isWaiting(note) || !note.doc.shot).map(note => [note,isWaiting(note) ? note.mark : documentMark(note)]);
    const {file} = entry,old = {image:entry.image,picture:file.picture,pictures:file.pictures,film:file.film};
    for (const key of ['text','cut','blob','picture','pictures','film','sound','html','used','problem']) delete file[key];
    Object.assign(file,got);
    entry.source = got.text || '';
    entry.stale = false;
    const drawn = draw(entry,old);
    // The page has the new content now.
    discard(old);
    await drawn;
    settle(entry,held);
    const placed = entry.live && held.length && entry.live.whenPlaced();
    done(entry);
    await placed;
  }

  // A page also changes with its styles, scripts and pictures. It can have hundreds, so they wait for each other.
  async function usesChanged({used = []}) {
    for (const [path,stamp] of used) if (await disk.stampOf(path).then(next => next !== stamp,() => false)) return true;
    return false;
  }

  /** Resolves when the file is in the panel, also when it cannot show its content. */
  function load(entry) {
    if (entry.kind && entry.kind !== 'problem') return Promise.resolve();
    return entry.loading ??= read(entry).finally(() => {entry.loading = null});
  }

  return {
    wait,load,
    /** The viewer of these files is gone. */
    close(entries) {
      isClosed = true;
      for (const {file,live} of entries) {
        discard(file);
        live?.close();
      }
    },
    /** Looks whether the file changed, and shows its new content. */
    async renew(entry) {
      if (!entry.kind || entry.loading) return;
      const {facts} = entry.file;
      let now;
      try {
        now = await disk.find(entry.name);
      } catch {
        // Without the machine the panel keeps what it has. The next look tries again.
        return;
      }
      if (now?.size === facts?.size && now?.modified === facts?.modified && !await usesChanged(entry.file) && !entry.stale) return;
      // The new content must not take the comment that the user writes.
      if (hasOpenComment(entry)) return void (entry.stale = true);
      if (!entry.loading) await (entry.loading = read(entry,true).finally(() => {entry.loading = null}));
    },
    /** What a file without a view says about itself. */
    unknown(entry,open) {
      const {size,problem,facts} = entry.file,kind = /\.(\w+)$/.exec(entry.name)?.[1];
      message(entry,`<h2>${esc(fileName(entry.name))}</h2><p>${problem ? esc(problem) : `Circus has no view for ${kind ? `${kind.toUpperCase()} files` : 'this kind of file'}.`}</p>
        ${problem ? '' : `<p>${sizeText(size)}</p>`}<button class="mainbtn"></button>`);
      const button = entry.page.querySelector('button');
      button.textContent = problem ? 'Try again' : 'Open in another program…';
      button.hidden = !problem && !facts?.editors;
      button.onclick = () => problem ? load(entry) : open(button,entry.file);
    }
  };
};
