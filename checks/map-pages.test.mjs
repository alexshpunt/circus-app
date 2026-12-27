import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { readMap, writeMap } from '../docs/architecture/pages.mjs';

const page = id => `<diagram id="${id}" name="Page ${id}">\n<root/>\n</diagram>`;
const map = (...ids) => `<mxfile host="embed.diagrams.net">\n${ids.map(page).join('\n')}\n</mxfile>\n`;

test('the map keeps its pages and their order in a file for each page', async t => {
  const path = await mkdtemp(join(tmpdir(),'circus-map-')),folder = pathToFileURL(path + '/');
  t.after(() => rm(path,{recursive:true}));

  assert.equal(await writeMap(folder,map('b','a')),map('b','a'));
  assert.equal(await readMap(folder),map('b','a'));

  await writeMap(folder,map('a','c'));
  assert.equal(await readMap(folder),map('a','c'));
  assert.deepEqual((await readdir(path)).sort(),['a.drawio','c.drawio','order.json']);

  await assert.rejects(writeMap(folder,map('a','a')),/ID of its own/);
  assert.equal(await readMap(folder),map('a','c'));
});
