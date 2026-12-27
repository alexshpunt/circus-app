// The map has a file for each page, so that a page can grow without the others. The editor gets them as one file.
import {readFile, readdir, writeFile, unlink} from 'node:fs/promises';

const ORDER = 'order.json';
const DIAGRAM = /<diagram [\s\S]*?<\/diagram>/g;
const PAGE_ID = /^<diagram [^>]*?\bid="([\w-]+)"/;

const wrap = diagrams => `<mxfile host="embed.diagrams.net">\n${diagrams.join('\n')}\n</mxfile>\n`;
const fileOf = id => `${id}.drawio`;

/** All pages as one draw.io file. `folder` is a URL that ends with a slash. */
export async function readMap(folder) {
  const order = JSON.parse(await readFile(new URL(ORDER, folder), 'utf8'));
  const files = await Promise.all(order.map(id => readFile(new URL(fileOf(id), folder), 'utf8')));
  return wrap(files.flatMap(xml => xml.match(DIAGRAM) ?? []));
}

/** Splits a draw.io file into its pages and returns what `readMap` gives after that. */
export async function writeMap(folder, xml) {
  const pages = new Map();
  for (const diagram of xml.match(DIAGRAM) ?? []) {
    const id = diagram.match(PAGE_ID)?.[1];
    if (!id || pages.has(id)) throw new Error(`A page needs an ID of its own: ${diagram.slice(0, 80)}`);
    pages.set(id, diagram);
  }
  if (!pages.size) throw new Error('The map has no pages');

  const known = await readdir(folder);
  for (const [id, diagram] of pages) await writeChanged(new URL(fileOf(id), folder), wrap([diagram]));
  await writeChanged(new URL(ORDER, folder), JSON.stringify([...pages.keys()], null, 2) + '\n');
  const gone = known.filter(name => name.endsWith('.drawio') && !pages.has(name.slice(0, -'.drawio'.length)));
  await Promise.all(gone.map(name => unlink(new URL(name, folder))));
  return wrap([...pages.values()]);
}

async function writeChanged(file, text) {
  const known = await readFile(file, 'utf8').catch(() => undefined);
  if (known !== text) await writeFile(file, text);
}
