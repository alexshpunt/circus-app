// Finds the browser checks that a change can break. No list says which check belongs to which file:
// - A program file selects each check that loads it, directly or through another file.
// - The page is one script of all its files, so each check loads all of them. A file of the page selects the checks
//   that share the most rare names with it: with the changed lines, with its path and in docs/source-map*.md.
// - A source that neither way knows selects all checks.
// The numbers behind these choices are in "Checks of a change" of docs/development.md.
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

// The most checks that the names select.
const MOST = 7;
// These open the whole page, so nearly any fault shows there. They take some seconds.
const WHOLE_PAGE = ['live','app-page'];
const GENERATED = 'prototype.html';
// It only registers files. These are in the change themselves, and a wrong entry stops the build.
const REGISTERS = ['src/editor/vendor/modules.json','src/editor/vendor/agent-modules.json','src/editor/vendor/work-modules.json','src/editor/vendor/settings-modules.json'];
const SOURCES = /^(src|kit|checks\/lib)\//;
const PROGRAM = /\.[cm]?js$/;

const isCheck = file => /^checks\/[^/]+\.cjs$/.test(file);
const checkOf = file => path.basename(file,'.cjs');

/** The files of the page, as the assembly of this checkout reads them. */
async function filesOfPage(root) {
  const {assemble,assembleApp} = await import(pathToFileURL(path.join(root,'src/assemble.mjs')));
  const files = new Set();
  const read = file => {
    const own = path.posix.join('src',file);
    files.add(own);
    return readFileSync(path.join(root,own),'utf8');
  };
  assemble(read,JSON.parse(read('example.json')));
  assembleApp(read);
  return files;
}

/** The files that a program names: './lib/app.cjs' from its folder, 'src/build.mjs' from the root. */
function filesNamedIn(root,file) {
  const text = readFileSync(path.join(root,file),'utf8'),names = [...text.matchAll(/['"`]([\w./-]+\.\w+)['"`]/g)].map(([,name]) => name);
  return names.flatMap(name => name.startsWith('.') ? path.posix.join(path.posix.dirname(file),name) : [name,path.posix.join(path.posix.dirname(file),name)])
    .filter(name => !name.startsWith('..') && existsSync(path.join(root,name)));
}

/** For each file the checks that load it. The assembly names all files of the page, so these count only when a check itself reads them. */
function findLoads(root,checks,page) {
  const named = new Map(),loads = new Map();
  for (const check of checks) {
    // Each run starts with the live check, so this one stands for the runner and what the runner loads.
    const seen = new Set([`checks/${check}.cjs`,...(check === 'live' ? ['checks/run.mjs'] : [])]);
    for (const file of seen) {
      if (!loads.has(file)) loads.set(file,new Set());
      loads.get(file).add(check);
      if (!PROGRAM.test(file) || page.has(file)) continue;
      if (!named.has(file)) named.set(file,filesNamedIn(root,file));
      for (const next of named.get(file)) if (!page.has(next) || file.startsWith('checks/')) seen.add(next);
    }
  }
  return loads;
}

const namesIn = text => new Set(text.match(/[A-Za-z][\w-]{3,}/g));
const wordsOf = name => new Set(name.toLowerCase().split(/[^a-z]+/).filter(word => word.length > 3).map(word => word.replace(/s$/,'')));

/** Checks that share names with something. A name that few checks have counts more. */
function createIndex(namesOf) {
  const owners = new Map(),size = Object.keys(namesOf).length;
  for (const [check,names] of Object.entries(namesOf)) for (const name of names) owners.set(name,[...owners.get(name) ?? [],check]);
  return (names,scores) => {
    for (const name of names) for (const check of owners.get(name) ?? []) {
      const rarity = Math.log(size / owners.get(name).length) ** 2;
      if (rarity) scores.set(check,(scores.get(check) ?? 0) + rarity);
    }
  };
}

/** Each part of the source map as {files, checks}. An older commit has a row of a table for each part. */
function readSourceMap(root) {
  const docs = path.join(root,'docs');
  if (!existsSync(docs)) return [];
  const pages = readdirSync(docs).filter(name => /^source-map.*\.md$/.test(name)).map(name => readFileSync(path.join(docs,name),'utf8'));
  return pages.flatMap(page => page.split(/^(?=## |\| )/m)).map(part => {
    const files = [...part.matchAll(/\]\(\.\.\/([^)#]+)/g)].map(([,name]) => name);
    return {files:new Set(files),checks:files.filter(isCheck).map(checkOf)};
  }).filter(({checks}) => checks.length);
}

const byScore = scores => [...scores].sort(([a,most],[b,more]) => more - most || a.localeCompare(b)).map(([check]) => check);

/** Joins rankings: a check that stands high in one of them comes before a check in the middle of all. */
function join(rankings) {
  const scores = new Map();
  for (const ranking of rankings) ranking.forEach((check,place) => scores.set(check,(scores.get(check) ?? 0) + 1 / (place + 3)));
  return byScore(scores);
}

/**
 * root: a folder with the checkout after the change. changes: [{file, text}] with the path from the root and the
 * lines that the change adds and removes. Returns {checks, reasons, unknown, unread}:
 * reasons: [{why, files, checks}]. unknown: the sources that select all checks. unread: files that no browser check uses.
 */
export async function selectChecks(root,changes) {
  const available = readdirSync(path.join(root,'checks')).filter(file => file.endsWith('.cjs')).map(checkOf);
  const page = await filesOfPage(root),loads = findLoads(root,available,page);
  const textOf = check => readFileSync(path.join(root,'checks',check + '.cjs'),'utf8');
  const addNames = createIndex(Object.fromEntries(available.map(check => [check,namesIn(textOf(check))])));
  const addWords = createIndex(Object.fromEntries(available.map(check => [check,wordsOf(check)])));
  const parts = readSourceMap(root);
  const lines = new Map(),paths = new Map(),map = new Map();
  const reasons = [],unknown = [],unread = [],inPage = [];

  for (const {file,text} of changes) {
    if (file === GENERATED) continue;
    const loaded = [...loads.get(file) ?? []];
    if (loaded.length) reasons.push({why:isCheck(file) ? 'changed' : 'loads',files:[file],checks:loaded});
    // A deleted file is in no list any more. The files that used it changed too.
    const isGone = !existsSync(path.join(root,file));
    if (page.has(file) || isGone && /^(src|kit)\//.test(file)) {
      const own = new Map();
      addNames(namesIn(text),own);
      addWords(wordsOf(file),own);
      const rows = parts.filter(({files}) => files.has(file));
      if (!own.size && !rows.length && !isGone && !REGISTERS.includes(file)) {unknown.push(file); continue;}
      inPage.push(file);
      addNames(namesIn(text),lines);
      addWords(wordsOf(file),paths);
      for (const {checks} of rows) for (const check of checks) map.set(check,(map.get(check) ?? 0) + 1 / checks.length);
    } else if (!loaded.length) (SOURCES.test(file) && !isGone ? unknown : unread).push(file);
  }

  if (inPage.length) {
    const named = join([lines,paths,map].map(byScore)).filter(check => available.includes(check)).slice(0,MOST);
    reasons.push({why:'names',files:inPage,checks:named},{why:'page',files:inPage,checks:WHOLE_PAGE.filter(check => available.includes(check))});
  }
  if (unknown.length) reasons.push({why:'unknown',files:unknown,checks:available});
  return {checks:[...new Set(reasons.flatMap(({checks}) => checks))].sort(),reasons,unknown,unread};
}
