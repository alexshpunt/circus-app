// Comments and drawings on what stands in an answer. They are those of Files, with the same buttons in the header:
// a text, a code and a page take them where they stand, and a page keeps its state. A picture, a film and a sound first
// plays or opens as usual, so its button "Comment" puts the viewer of Files into its place.
// A comment on a file belongs to the file, so Files shows it too. A page that is in no file has the ID of its place.
const {inPage,inRows} = require('files/again');
const {findPlace} = require('contents/places');
const {EMPTY} = require('contents/index');
const createLineNotes = require('changes/line-notes');
const pathFrom = require('links/path');
const {reveal} = require('reveal');
const {create} = require('embeds/insert');

const MEDIA = ['picture','film','sound'];
// The viewer of a medium has a hint or a player below it, in pixels. A sound has the height of its wave and its buttons.
const BELOW = {picture:80,film:150,sound:330};
const LEAST_HIGH = 260,MOST_HIGH = 640;

/** What a page gets that takes no comments, such as one in a question. */
const QUIET = {notes:{...EMPTY.notes,annotations:[],thread:{place() {}}},drawing:EMPTY.drawing};

const baseName = path => path.split('/').at(-1);

/**
 * chat: the column of the chat. room: where the window of a comment can stand. commentIcon: the drawing of its button.
 * nameOf(box): the ID of a place. draw(box): draws a place that is not near the screen yet.
 */
module.exports = function createComments({contents,chat,room,commentIcon,nameOf,draw}) {
  const covers = new Map();
  let viewers,isOn = false;

  /** Another view around the place has comments of its own, and a question is not an answer. */
  const takes = box => !!box.closest('.reply') && chat.contains(box) && !box.closest('.ask') && !box.parentElement.closest('.takes-comments');
  const isShown = box => box.getClientRects().length > 0;
  function show(target) {
    const details = target.closest('details');
    if (details) details.open = true;
    reveal(target,target,{hold:true});
  }

  function pageOf(name,title) {
    const page = create('div',{className:'review-page',tabIndex:-1});
    page.setAttribute('aria-label',title);
    return {name,title,label:title,page,answer:false,scope:'Start'};
  }

  /** A text, a code or a page. rows: the lines of a code. Returns what page.js needs to show its page. */
  function cover(box,{kind,name,title,rows,before}) {
    const body = box.querySelector(':scope > .embed-body'),id = name ? undefined : nameOf(box);
    const doc = pageOf(name ?? `${title} in the chat`,name ? baseName(name) : title);
    Object.assign(doc,name ? {disk:true} : {thing:{id,name:title}});
    doc.placeOf = scope => !scope || scope === doc.label ? doc.label : `${doc.label} · ${scope}`;
    if (kind !== 'page') {
      doc.page = body;
      body.classList.add('review-page');
    }
    const comments = contents.add({root:box,stage:body,room,before,current:() => doc,beside:() => contents.targetAt(box),
      isShown:() => isShown(box),
      canPick:() => !rows,
      picked:value => doc.live?.pick(value),
      isReady:() => kind !== 'page' || !!doc.live?.isReady(),
      repaint:() => doc.live?.share(),
      open() {},
      bring:({target}) => show(target),
      changed() {
        doc.live?.share();
        adopt();
      }});
    const {notes,drawing,passages} = comments;
    doc.shots = drawing;

    if (kind === 'markdown') passages.watch(doc);
    if (rows) {
      Object.assign(doc,{diff:{rows},element:body});
      body.classList.add('diff-page');
      const {noteAt} = createLineNotes({page:body,docOf:() => doc,fileName:baseName,notes,anchor:{file:true},
        codeText:lines => lines.map(({text}) => text).join('\n')});
      doc.places = {find(mark) {
        const place = mark.anchor.rows && inRows(rows,mark);
        // The place can show only some lines of the file.
        return place && place.rows.every(index => body.querySelector(`[data-row="${index}"]`)) ? noteAt(doc,place) : null;
      }};
    }

    const isOwn = ({artifact,disk,thing}) => name ? !!disk && artifact === name : thing?.id === id;
    /** Shows the comments that the message has and this place does not, such as those from Files. */
    function adopt() {
      if (kind === 'page' && !doc.live) return;
      for (const mark of notes.documents.entries()) {
        if (!isOwn(mark) || notes.has(mark)) continue;
        const note = findPlace(doc,mark,{inPage});
        // Files shows a comment whose words are gone.
        if (!note || note.lost) continue;
        note.mark = mark;
        if (!mark.sent) note.text = mark.comment;
        if (!notes.annotations.includes(note)) notes.annotations.push(note);
      }
      notes.refresh();
    }
    const own = {
      doc,notes,drawing,adopt,
      isPicking:passages.isPicking,stopPicking:() => passages.pick(false),
      changed:() => comments.show(),
      /** The page of this place shows now. */
      started(live) {
        doc.live = live;
        const {bring} = doc.places;
        doc.places.bring = note => {
          bring(note);
          show(note.target);
        };
        comments.show();
        adopt();
      },
      has:notes.has,reveal:notes.reveal,
      sync() {
        notes.sync();
        adopt();
      },
      stop:comments.remove
    };
    covers.set(box,own);
    comments.show();
    adopt();
    return own;
  }

  /** The button that puts the viewer of Files into the place of a picture, a film or a sound. */
  function offer(box,{kind,name,moves,before}) {
    const body = box.querySelector(':scope > .embed-body'),[media] = body.children;
    const button = create('button',{type:'button',className:'embed-comment',title:'Comment or draw here',innerHTML:commentIcon + '<span class="embed-comment-name">Comment</span>'});
    button.setAttribute('aria-label','Comment');
    let viewer;
    function close() {
      viewer.close();
      viewer = null;
      body.replaceChildren(media);
      paint();
    }
    function open() {
      const high = kind === 'sound' ? BELOW.sound : media.offsetHeight + (moves ? BELOW.film : BELOW[kind]);
      const stage = create('div',{className:'review-stage'});
      stage.style.height = Math.max(LEAST_HIGH,Math.min(high,MOST_HIGH)) + 'px';
      for (const player of media.querySelectorAll('video,audio')) player.pause();
      body.replaceChildren(stage);
      viewer = viewers.create({root:box,beside:() => contents.targetAt(box),isShown:() => isShown(box),comments:{before,room}});
      viewer.open(viewer.docAt(name));
      paint();
    }
    function paint() {
      button.hidden = !isOn;
      button.setAttribute('aria-pressed',String(!!viewer));
    }
    button.onclick = () => {
      if (viewer) close();
      else open();
    };
    before.before(button);
    paint();
    // The viewer itself is one of the views with comments, see files/viewer.js.
    covers.set(box,{has:() => false,sync() {},follow() {
      if (!isOn && viewer) close();
      else paint();
    },stop() {
      viewer?.close();
      viewer = null;
    }});
  }

  function stop(box) {
    covers.get(box)?.stop();
    covers.delete(box);
  }
  contents.follow(value => {
    isOn = value;
    for (const own of covers.values()) own.follow?.();
  });

  const inChat = id => id && [...chat.querySelectorAll('.reply .reply-embed')].find(box => takes(box) && nameOf(box) === id);
  const ownerOf = mark => [...covers.values()].find(own => own.has(mark));
  return {
    stop,
    /** The places that left the page. */
    gone:() => [...covers.keys()].filter(box => !box.isConnected),
    connect(next) {viewers = next},
    /**
     * Gives a place its comments after its content is there. file: its path, if it is a file. folder: the project.
     * isOwn: it is a file or a page of this chat. before: the button that stays last. Returns what a page needs.
     */
    start(box,{kind,file,folder,title,rows,moves,isOwn = false,before}) {
      const name = file && pathFrom('x',file,folder);
      if (isOwn && takes(box)) {
        if (kind === 'page' || kind === 'markdown' || kind === 'code') return cover(box,{kind,name,title,rows,before});
        if (MEDIA.includes(kind) && name && viewers) offer(box,{kind,name,moves,before});
      }
      return kind === 'page' ? {...QUIET,doc:pageOf(name ?? title,title),isPicking:() => false,stopPicking() {},changed() {},started() {}} : undefined;
    },
    /** All places as one view, for the list of the message. */
    review:{
      has:mark => !!ownerOf(mark) || !!inChat(mark.thing?.id),
      sync() {for (const own of covers.values()) own.sync()},
      async reveal(mark) {
        if (!ownerOf(mark)) {
          const box = inChat(mark.thing.id);
          reveal(box,box,{hold:true});
          await draw(box);
        }
        ownerOf(mark)?.reveal(mark);
      },
      picture:() => null
    }
  };
};
