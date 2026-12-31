// Which changed lines of the interface no state of Circus Prototype shows, see docs/states.md.
import {execFileSync} from 'node:child_process';
import {standIns} from '../../src/app/stand-ins.mjs';

// Files that only draw the samples of the prototype in the browser, or a page that has no states.
const OUTSIDE = /(?:^|\/)(?:vendor|states|review|samples?)(?:\/|\.js$)|^(?:edition|kit|review|playback)\b|samples?\.js$|\.json$/;
/** A file of src/ whose code the states must show. */
export const needsStates = file => /\.(?:js|css|html)$/.test(file) && !(file in standIns) && !OUTSIDE.test(file);

// What the user can see: markup, a text or a name of something, and a class or an attribute that a style can use.
const DRAWS = /<\/?[a-z][a-z0-9-]*[\s>]|\b(?:textContent|innerHTML|innerText|className|classList|placeholder|title|hidden|disabled|dataset|style)\b|setAttribute\(|aria-|(['"`])(?:[A-Z][^'"`]*|[^'"`]*[a-z,.!?…] [^'"`]*)\1/;
/** parts: of coverage.missing(). isStyle: the file is a style sheet, and each rule draws. */
export const drawing = (parts, isStyle) => parts.filter(({text}) => isStyle || DRAWS.test(text));

/** The numbers of the lines that a diff with -U0 adds, by their file in src/. */
export function readChanges(diff) {
  const changes = new Map();
  let lines;
  for (const line of diff.split('\n')) {
    const [,file] = /^\+\+\+ b\/src\/(.+)$/.exec(line) ?? [];
    if (file) changes.set(file,lines = new Set());
    else if (line.startsWith('+++ ')) lines = undefined;
    const [,start,count = 1] = /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/.exec(line) ?? [];
    if (start && lines) for (let index = 0; index < count; index++) lines.add(Number(start) + index);
  }
  return changes;
}
/** Only the own changes: what the other branch got meanwhile is not a change here. */
export const changesSince = (commit, cwd) => readChanges(execFileSync('git',['diff','--merge-base','-U0','--no-ext-diff',commit,'--','src'],{cwd,encoding:'utf8',maxBuffer:1e9}));

/** A line can say why no state shows it, on the same line or in the comment before it: No state: <reason>. */
export const isExcused = (source, line) => source.split('\n').slice(Math.max(0,line - 2),line).some(text => /\bNo state: \S/.test(text));
