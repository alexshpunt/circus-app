// Which code of src/ ran in the page. The browser tells it for its scripts and style sheets, and these hold the files of src/
// with some lines left out.
import {createHash} from 'node:crypto';

/** Collects what ran in several pages. */
export function createCoverage() {
  // The text of a script or a style sheet, and for each of its characters if it ran in some page.
  const texts = new Map();
  function textOf(text) {
    const key = createHash('sha1').update(text).digest('hex');
    if (!texts.has(key)) texts.set(key,{text,ran:new Uint8Array(text.length)});
    return texts.get(key);
  }
  return {
    /** entries: of page.coverage.stopJSCoverage(). */
    addScripts(entries) {
      for (const {source,functions} of entries) {
        if (!source) continue;
        const {ran} = textOf(source),now = new Uint8Array(source.length).fill(1);
        // An inner range comes after the one around it.
        for (const {ranges} of functions) for (const {startOffset,endOffset,count} of ranges) now.fill(count ? 1 : 0,startOffset,endOffset);
        for (let at = 0; at < now.length; at++) ran[at] |= now[at];
      }
    },
    /** entries: of page.coverage.stopCSSCoverage(). */
    addStyles(entries) {
      for (const {text,ranges} of entries) {
        if (!text) continue;
        const {ran} = textOf(text);
        for (const {start,end} of ranges) ran.fill(1,start,end);
      }
    },
    /**
     * The parts of a file that never ran: {line, text}, a part for each line. undefined when no page has the file.
     * @param {string} source The text of the file.
     */
    missing(source) {
      const lines = source.split('\n'),found = [...texts.values()].map(entry => ({...entry,places:placesOf(lines,entry.text)})).filter(({places}) => places);
      if (!found.length) return;
      return lines.flatMap((line, index) => {
        const all = found.filter(({places}) => places[index] >= 0);
        if (!all.length) return [];
        let text = '';
        for (let at = 0; at < line.length; at++) text += all.some(({ran,places}) => ran[places[index] + at]) ? '\0' : line[at];
        return text.split('\0').map(part => part.trim()).filter(part => /[\w$]/.test(part)).map(text => ({line:index + 1,text}));
      });
    }
  };
}

/** Where each line of the file begins in the text, or -1. undefined when the file is not there. */
function placesOf(lines, text) {
  const isCode = line => line.trim() && !/^\s*(?:\/\/|\/?\*)/.test(line);
  const start = Math.max(0,lines.findIndex(isCode)),known = lines.map((line, index) => index).filter(index => index >= start && isCode(lines[index]) && lines[index].trim().length > 12);
  if (!known.length) return;
  // Two lines together are in no other file.
  const pair = known.slice(0,2).map(index => lines[index]);
  let at = -1;
  for (let from = text.indexOf(pair[0]); from >= 0; from = text.indexOf(pair[0],from + 1)) {
    const next = pair[1] ? text.indexOf(pair[1],from) : from;
    if (next >= 0 && next - from < 4000) {at = from;break}
  }
  if (at < 0) return;
  const places = lines.map(() => -1);
  let last = at,missed = 0;
  for (let index = start; index < lines.length; index++) {
    if (!isCode(lines[index])) continue;
    const place = text.indexOf(lines[index],last);
    // The build puts another text in the place of a line such as /*SLOT*/.
    if (place < 0 || place - last > 4000 && !/\/\*[A-Z_]+\*\//.test(lines.slice(Math.max(0,index - 6),index).join())) {missed++;continue}
    places[index] = place;
    last = place + lines[index].length;
  }
  return missed < lines.length / 2 ? places : undefined;
}
