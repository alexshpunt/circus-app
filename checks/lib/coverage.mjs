// Which code of src/ ran in the page. The browser tells it for its scripts and style sheets, and these hold the files of src/
// with some lines left out.
import {createHash} from 'node:crypto';
import {deserialize,serialize} from 'node:v8';
import {gunzipSync,gzipSync} from 'node:zlib';

/** Collects what ran in several pages. */
export function createCoverage() {
  // The text of a script or a style sheet, and for each of its characters if it ran in some page.
  const texts = new Map();
  function textOf(text, isStyle) {
    const key = isStyle + createHash('sha1').update(text).digest('hex');
    if (!texts.has(key)) texts.set(key,{text,isStyle,ran:isStyle ? withoutState(text) : new Uint8Array(text.length)});
    return texts.get(key);
  }
  return {
    /** All of it as bytes, for a run in parts on several machines. */
    save:() => gzipSync(serialize([...texts])),
    /** Adds what another part saved. */
    add(bytes) {
      for (const [key,{text,isStyle,ran}] of deserialize(gunzipSync(bytes))) {
        const own = texts.get(key)?.ran;
        if (own) for (let at = 0; at < own.length; at++) own[at] |= ran[at];
        else texts.set(key,{text,isStyle,ran});
      }
    },
    /** entries: of page.coverage.stopJSCoverage(). */
    addScripts(entries) {
      for (const {source,functions} of entries) {
        if (!source) continue;
        const {ran} = textOf(source,false),now = new Uint8Array(source.length).fill(1);
        // An inner range comes after the one around it.
        for (const {ranges} of functions) for (const {startOffset,endOffset,count} of ranges) now.fill(count ? 1 : 0,startOffset,endOffset);
        for (let at = 0; at < now.length; at++) ran[at] |= now[at];
      }
    },
    /** entries: of page.coverage.stopCSSCoverage(). */
    addStyles(entries) {
      for (const {text,ranges} of entries) {
        if (!text) continue;
        const {ran} = textOf(text,true);
        for (const {start,end} of ranges) ran.fill(1,start,end);
      }
    },
    /**
     * The parts of a file that never ran: {line, text}, a part for each line. undefined when no page has the file.
     * @param {string} source The text of the file.
     */
    missing(source) {
      const lines = source.split('\n'),found = [...texts.values()].filter(entry => holds(entry,lines)).map(entry => ({...entry,places:placesOf(lines,entry)})).filter(({places}) => places);
      if (!found.length) return;
      return lines.flatMap((line, index) => {
        const here = found.filter(({places}) => places[index] >= 0),styles = here.filter(({isStyle}) => isStyle);
        // A script can hold a style sheet as a text. It ran then, but the rules say nothing about this.
        const all = styles.length ? styles : here;
        if (!all.length) return [];
        let text = '';
        for (let at = 0; at < line.length; at++) text += all.some(({ran,places}) => ran[places[index] + at]) ? '\0' : line[at];
        return text.split('\0').map(part => part.trim()).filter(part => /[\w$]/.test(part)).map(text => ({line:index + 1,text}));
      });
    }
  };
}

// The browser does not tell if these rules are in use, or they need the mouse or a setting of the computer.
const UNTOLD = /^@(?!media|supports|container|layer)|prefers-|forced-colors|print|:(?:hover|active|focus)|::/;
/** For each character of a style sheet 1 when no state can show it, such as a rule for the mouse. */
function withoutState(text) {
  const done = new Uint8Array(text.length).fill(1),open = [];
  // Comments have no rules, and a brace in one is no brace.
  const code = text.replace(/\/\*[^]*?\*\//g,comment => ' '.repeat(comment.length));
  let start = 0;
  for (let at = 0; at < code.length; at++) {
    if (code[at] === '{') {
      open.push({start,name:code.slice(start,at).trim()});
      start = at + 1;
    } else if (code[at] === '}') {
      const rule = open.pop();
      if (rule && !rule.name.startsWith('@') && ![...open,rule].some(({name}) => UNTOLD.test(name))) done.fill(0,rule.start,at);
      start = at + 1;
    } else if (code[at] === ';') start = at + 1;
  }
  return done;
}

/** A quick look before placesOf(): does the text have enough lines of the file at all? */
function holds(entry, lines) {
  entry.lines ??= new Set(entry.text.split('\n'));
  const code = lines.filter(isCode);
  return code.filter(line => entry.lines.has(line)).length >= Math.min(8,code.length / 2) - 1;
}
const isCode = line => line.trim() && !/^\s*(?:\/\/|\/?\*)/.test(line);
/**
 * Where each line of the file begins in the text, or -1. undefined when the file is not there. A page can also hold a file in
 * a string, with \n and not with an end of the line. Such a copy runs in another page.
 */
function placesOf(lines, entry) {
  // Once for each text, because some have megabytes.
  const text = entry.withEnd ??= entry.text + '\n';
  const known = lines.flatMap((line, index) => isCode(line) && line.trim().length > 12 ? [index] : []),count = lines.filter(isCode).length;
  let best;
  // Two lines together are in few other files. A page can have only a part of a file, such as its style sheet.
  for (let first = 0; first < Math.min(known.length,60) && (!best || best.found < count / 2); first++) {
    if (!entry.lines.has(lines[known[first]])) continue;
    const [line,next] = known.slice(first,first + 2).map(index => lines[index] + '\n');
    for (let from = text.indexOf(line); from >= 0; from = text.indexOf(line,from + 1)) {
      if (next !== undefined && !text.slice(from,from + 4000 + next.length).includes(next)) continue;
      const own = follow(lines,text,known[first],from);
      if (!best || own.found > best.found) best = own;
    }
  }
  return best && best.found >= Math.min(8,count / 2) && best.found > count / 8 ? best.places : undefined;
}
/** The places of the lines from this one on, when it stands there. */
function follow(lines, text, first, start) {
  const places = lines.map(() => -1);
  let last = start,found = 0;
  for (let index = first; index < lines.length; index++) {
    if (!isCode(lines[index])) continue;
    const line = lines[index] + '\n';
    // Not in the whole text: it has megabytes, and most lines that are not near are not there at all.
    let place = text.slice(last,last + 4000 + line.length).indexOf(line);
    if (place >= 0) place += last;
    // The build puts another text in the place of a line such as /*SLOT*/.
    else if (/\/\*[A-Z_]+\*\//.test(lines.slice(Math.max(0,index - 6),index).join())) place = text.indexOf(line,last);
    if (place < 0) continue;
    places[index] = place;
    last = place + lines[index].length;
    found++;
  }
  return {places,found};
}
