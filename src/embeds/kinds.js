// Each kind of content that an answer can hold. A kind says what stands in its box, what Copy gives and how the box looks
// at its full height. The header with the buttons is the same for all of them (insert.js).
// checks/embeds-kinds.cjs takes the kinds from here, and wants a sample of each.
const {sizeText} = require('files/formats');
const {create} = require('embeds/insert');
const {nameOf,shown} = require('links/names');
// The rest of a long file comes with Expand.
const FIRST_LINES = 400,PART_LINES = 200;
const MOST_HIGH = 480; // as in styles.js

const count = (first,last) => first === last ? `line ${first}` : `lines ${first}–${last}`;
/** A picture or a film is smaller than it could be, because its box is not high enough. */
function isLow(media,width,height) {
  const room = media.parentElement.clientWidth,wide = Math.min(parseFloat(media.style.width) || width,room);
  return !!width && wide * height / width > MOST_HIGH + 1;
}

// The agent can give a file without a path, see given.js.
const addressOf = ({found,given}) => given ? {copies:'Copy the address',copy:() => given.address()} : {copies:'Copy the path',copy:() => shown(found.path)};

/**
 * `found` is the file, `name` what the agent calls it, `words` what the agent says about it.
 * given: only for a file without a path, {address()}. steps, render: see index.js.
 * A kind gives {range, note, copies, copy(), weight, view(box)}. For the view see insert.js. rows: the lines of the whole file.
 */
const KINDS = {
  folder:addressOf,
  unknown:facts => ({range:sizeText(facts.size),...addressOf(facts)}),

  picture({url,words,name,frame,width,picture}) {
    picture.alt = words || nameOf(name);
    // Without a header, only the tooltip has the words of the agent.
    if (frame === 'none' && words) picture.title = words;
    if (width) picture.style.width = width + 'px';
    return {url,range:picture.naturalWidth ? `${picture.naturalWidth} × ${picture.naturalHeight}` : '',copies:'Copy the picture',copy:() => picture,view() {
      // The browser keeps the picture while something shows it, so the next one is there at once.
      const image = picture.cloneNode();
      return {element:create('div',{className:'embed-media'},image),isCut:() => isLow(image,image.naturalWidth,image.naturalHeight)};
    }};
  },
  film:({url,words,name,...file}) => ({...addressOf(file),view() {
    const film = create('video',{controls:true,preload:'metadata',src:url,ariaLabel:words || name});
    return {element:create('div',{className:'embed-media'},film),isCut:() => isLow(film,film.videoWidth,film.videoHeight)};
  }}),
  sound:({url,words,name,...file}) => ({...addressOf(file),view:() =>
    ({element:create('div',{className:'embed-media'},create('audio',{controls:true,preload:'metadata',src:url,ariaLabel:words || name})),isCut:() => false})}),

  markdown({text,all,render}) {
    const html = render(text);
    return {weight:html.length + text.length,copies:'Copy the file as Markdown',copy:all,view:() => ({scrolls:true,element:create('div',{className:'embed-text md',innerHTML:html})})};
  },
  code({path,text,all,first,last,steps}) {
    const {rows} = steps.editDiff({path,after:text}),from = first ? first - 1 : 0,shown = first ? rows.slice(from,Number(last)) : rows;
    const drawn = rows => rows.map(row => steps.codeRow({...row,kind:'same'})).join(''),start = drawn(shown.slice(0,FIRST_LINES));
    // The lines as they are in the file, with their own spaces.
    const lines = () => text.split(/\r?\n/).slice(from,from + shown.length).join('\n');
    return {rows,range:first && shown.length ? count(from + 1,from + shown.length) : '',weight:start.length + 3 * text.length,
      copies:!first ? 'Copy the file' : shown.length === 1 ? 'Copy this line' : 'Copy these lines',copy:first ? lines : all,view() {
        const element = create('div',{className:'embed-text code-rows',innerHTML:start});
        let isWhole = shown.length <= FIRST_LINES;
        return {scrolls:true,element,isCut:isWhole ? undefined : () => true,open() {
          if (isWhole) return;
          isWhole = true;
          for (let at = FIRST_LINES; at < shown.length; at += PART_LINES) {
            const part = shown.slice(at,at + PART_LINES),box = create('div',{className:'embed-rows',innerHTML:drawn(part)});
            box.style.setProperty('--rows',part.length);
            element.append(box);
          }
        }};
      }};
  },
  /** startPage(box, inside, page): the frame, see index.js. A page without a file is a part of the answer. */
  page({page,source,found,height,startPage}) {
    return {name:page.html.title || 'Page',copies:'Copy the HTML',copy:source,weight:page.weight,view(box,update) {
      const inside = create('div',{className:'embed-page' + (found ? ' from-file' : '')});
      let frame,isWhole = false,isCut = false;
      return {element:inside,isCut:() => isCut,
        open(isOpen) {
          isWhole = isOpen;
          frame?.open(isOpen);
        },
        // The frame loads only in the document. comments: see comments.js.
        start(comments) {
          frame = startPage(box,inside,page,{height,comments,isOpen:isWhole,onCut(next) {
            isCut = next;
            update();
          }});
        }};
    }};
  }
};
module.exports = {KINDS,FIRST_LINES};
