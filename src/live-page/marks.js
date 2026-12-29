// Comments and drawings on a web page that runs apart from Circus: a site of the Windows app or the frame of an HTML
// file. The page finds what the user marks (inside.js), the comments themselves are the same as in every document.
const createSheet = require('live-page/sheet'),{register} = require('panel-find/parts');
const LOOKS = {hover:'review-hover',saved:'review-target',draft:'review-target',current:'review-current'};
const ANSWER_MS = 3000;
const OUTLINE = ['outline','outline-offset','border-radius'];

let isStyled = false;
function addStyles() {
  if (isStyled) return;
  isStyled = true;
  document.head.append(Object.assign(document.createElement('style'),{textContent:require('live-page/styles')}));
}

/**
 * place: the element under the page. page: {tell(message), picture(), focus(), leave()}, the link to the page.
 * notes(), drawing(): the comments and the pen of the view. isPicking(), stopPicking(): the choice of an element.
 * changed(): the page can take marks now, or not any more. found(note, isThere): the page looked for a comment.
 */
module.exports = function createPageMarks({place,page,notes,drawing,isPicking,stopPicking,changed,found = () => {},givesWay}) {
  addStyles();
  let doc = null,ready = false,pending = null,serial = 0;
  const tell = message => {if (ready) page.tell(message)};
  // The search of the side panel asks the page. A page that hangs or runs no script has no answer.
  const asked = new Map();
  let questions = 0;
  const ask = question => new Promise((resolve, reject) => {
    const number = ++questions;
    if (!ready) return void reject(new Error('The page does not answer'));
    asked.set(number,resolve);
    page.tell({find:{...question,number}});
    setTimeout(() => {if (asked.delete(number)) reject(new Error('The page does not answer'))},ANSWER_MS);
  });
  register(place,{
    read:async () => (await ask({read:true})).lines.map(String),
    look:pattern => ask({pattern:pattern.source}).then(({count}) => Number(count) || 0,() => 0),
    show:(index, stays) => tell({find:{show:index,stays}}),rest:() => tell({find:{show:-1}}),clear:() => tell({find:{clear:true}})
  });
  const sheet = createSheet({place,tell,picture:page.picture,focus:page.focus,lost:() => drawing().stop(),givesWay});

  // The marks look as in the documents of the app, also in its other theme.
  function looksOf() {
    const probe = document.createElement('div'),looks = {},tones = {};
    place.append(probe);
    for (const [name,style] of Object.entries(LOOKS)) {
      probe.className = style;
      const own = getComputedStyle(probe);
      looks[name] = OUTLINE.map(each => each + ':' + own.getPropertyValue(each)).join(';');
      tones[name] = getComputedStyle(place,`::highlight(review-${name})`).backgroundColor;
      looks[name + 'Words'] = 'background-color:' + tones[name] + (name === 'saved' ? ';box-sizing:border-box;border-bottom:1px dotted ' + own.outlineColor : '');
    }
    probe.remove();
    return {looks,tones};
  }
  // A comment that waits for its file has no place yet.
  const ownNotes = () => [...new Set([...notes().annotations,notes().active()])].filter(note => note?.place && note.doc === doc && !note.waiting);
  function share() {
    if (!ready || !doc) return;
    const active = notes().active(),shown = ownNotes();
    // A comment that is gone leaves its marks.
    for (const row of doc.sheet?.querySelectorAll('.site-mark') ?? []) if (!shown.some(({rows}) => rows?.includes(row))) row.remove();
    const {looks,tones} = looksOf(),lookOf = note => note === active ? 'current' : note.mark && !note.mark.sent ? 'draft' : 'saved';
    for (const note of shown) if (!note.place.element) for (const row of note.rows) {
      row.classList.add('words');
      row.style.backgroundColor = note.lost ? '' : tones[lookOf(note)];
    }
    tell({looks,notes:shown.map(note => ({id:note.siteId,place:note.place,look:lookOf(note)}))});
  }
  // The place of a comment on the sheet. The menu stands next to it. A place that is gone has the middle of the view.
  function lay(note,rects) {
    const {sheet,view} = note.doc,middle = {x:(view?.x || 0) + (view?.width || 0) / 2,y:(view?.y || 0) + 60,width:1,height:1};
    const wanted = rects.length ? rects : note.rects || [middle];
    if (rects.length) note.rects = rects;
    note.rows ??= [];
    while (note.rows.length < wanted.length) note.rows.push(Object.assign(document.createElement('div'),{className:'site-mark'}));
    for (const extra of note.rows.splice(wanted.length)) extra.remove();
    for (const [i,row] of note.rows.entries()) {
      const {x,y,width,height} = wanted[i];
      Object.assign(row.style,{left:x + 'px',top:y + 'px',width:width + 'px',height:height + 'px'});
      if (row.parentNode !== sheet) sheet.append(row);
    }
    note.target = note.rows[0];
    return note;
  }
  const sourceOf = ({doc,scope}) => doc.placeOf?.(scope) ?? (scope || doc.title);
  const placed = (note,place) => Object.assign(note,{place,siteId:++serial,source:sourceOf(note)});

  function chosen({place,quote,scope,rects}) {
    if (!doc || !notes().isOn()) return;
    const key = JSON.stringify(place),old = ownNotes().find(note => JSON.stringify(note.place) === key);
    notes().show(lay(old || placed({doc,quote,scope:scope || doc.title,messages:[],text:''},place),rects));
    // The next key belongs to the page again: Enter starts the comment, Ctrl+C copies the text.
  }
  // A comment opens as soon as the page has its place, at the latest with the whole page.
  function showPending() {
    if (!pending || (pending.doc.host || pending.doc) !== doc) return;
    const note = pending;
    pending = null;
    notes().show(note,true);
  }
  const answers = {
    searched(answer) {
      asked.get(answer.number)?.(answer);
      asked.delete(answer.number);
    },
    hello(_,{view:first}) {
      ready = true;
      sheet.setView(first);
      sheet.restart();
      notes().refresh();
      changed();
    },
    view:sheet.setView,
    settled:sheet.settled,
    contents(list) {
      sheet.contents(list);
      drawing().refresh();
    },
    places(places) {
      for (const note of ownNotes()) if (note.siteId in places) {
        const rects = places[note.siteId];
        lay(note,rects ?? []);
        found(note,!!rects);
      }
      notes().thread.place();
      if (places[pending?.siteId]?.length) showPending();
    },
    whole:showPending,
    chosen,
    opened(id) {
      const note = ownNotes().find(({siteId}) => siteId === id);
      if (!note) return;
      notes().show(note,true);
      page.leave();
    },
    number(number) {
      sheet.pressNumber(number);
      page.leave();
    },
    pressed:() => (doc?.page ?? place).dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})),
    key(key) {
      if (isPicking()) return stopPicking();
      doc?.page.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
      if (key === 'Enter') page.leave();
    }
  };
  return {
    aside:sheet.aside,share,
    addSheet(entry) {
      sheet.addSheet(entry);
      entry.places = {...entry.places,facts:({place}) => place?.element && {about:'Element: `' + place.css.join(' >>> ') + '`'}};
    },
    isReady:() => ready,
    /** Shows another document, or none. */
    show(next) {
      doc = next;
      sheet.show(doc);
      sheet.restart();
      notes().refresh();
      changed();
    },
    /** Puts a comment on a document that has just opened. */
    again:(note,entry) => lay(Object.assign(note,{doc:entry,rows:null}),[]),
    /** The comment that a mark describes. */
    restore(entry,mark) {
      if (mark.anchor.shot) return drawing().restore(entry,mark);
      return lay(placed({doc:entry,mark,quote:mark.quote,scope:mark.scope,messages:[],text:mark.sent ? '' : mark.comment},mark.anchor),[]);
    },
    /** Scrolls to a comment. */
    bring(note) {
      if (note.place) tell({reveal:note.siteId});
      else note.target.scrollIntoView({block:'center',inline:'nearest'});
    },
    /** Opens a comment when the page has its place. */
    showLater(note) {pending = note},
    pick(value) {
      sheet.pick(value);
      if (value) page.focus();
    },
    take(message) {for (const [name,value] of Object.entries(message)) if (Object.hasOwn(answers,name) && value) answers[name](value,message)},
    /** No script is in the page, such as in a PDF, after a crash or before a new start. */
    lose() {
      ready = false;
      stopPicking();
      drawing().stop();
      changed();
    }
  };
};
