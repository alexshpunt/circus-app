// The page of the app has no samples, and the prototype keeps them.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { Script } from 'node:vm';
import { assemble, assembleApp } from '../src/assemble.mjs';
import { standIns } from '../src/app/stand-ins.mjs';

const read = file => readFileSync(new URL('../src/' + file, import.meta.url), 'utf8');
const SAMPLE_WORDS = /lantern|fieldwork|mira@|gpt-6|claude-opus|\/work\/website|product launch|photo walk|circus discussion|ui kit</i;
/** Shorter lines can stand in the product by chance. */
const TELLING_LINE = 50;

// The text of the chats is a string in the page, so a line of a source stands there as part of JSON.
const embedded = text => JSON.stringify(text).slice(1,-1).replaceAll('<','\\u003c');
/** The longest piece of a line that is the same in each form. The page has some MB, so one search for it comes before the others. */
const pieceOf = line => line.match(/[^"\\<\p{Cc}\p{Cs}]+/gu)?.reduce((longest, piece) => piece.length > longest.length ? piece : longest) ?? '';
const has = (page, line) => [line, embedded(line), embedded(embedded(line))].some(text => page.includes(text));

let documents;
const app = assembleApp(read, (...pages) => {documents = pages;});

test('the app has no line of a file with samples', () => {
  // The same line can also stand in a file of the app.
  const files = readdirSync(new URL('../src/', import.meta.url), {recursive: true}).filter(file => /\.(?:js|css|html)$/.test(file));
  const own = files.filter(file => !Object.hasOwn(standIns, file)).map(read).join('\n');
  const found = Object.keys(standIns).flatMap(file => read(file).split('\n').map(line => line.trim())
    .filter(line => line.length > TELLING_LINE && app.includes(pieceOf(line)) && !own.includes(line) && has(app,line)).map(line => file + ': ' + line.slice(0,100)));
  assert.deepEqual(found, []);
});

test('no name of a sample is in the app', () => {
  // An emoji can have the name of a sample, such as a red paper lantern.
  const withoutEmoji = assembleApp(file => file === 'built-in/emoji/data.js' ? 'module.exports = [];' : read(file), () => {});
  assert.deepEqual([...withoutEmoji.matchAll(new RegExp('.{0,60}(?:' + SAMPLE_WORDS.source + ').{0,30}','gi'))].map(([text]) => text), []);
});

test('the scripts of the app compile', () => {
  for (const page of documents) {
    for (const [, script] of page.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Script(script);
  }
});

test('the prototype keeps the samples', () => {
  const prototype = assemble(read, JSON.parse(read('example.json')));
  for (const word of ['Fieldwork','Lantern Goods','Product launch','Open the UI kit (prototype only)']) assert.ok(prototype.includes(word), word);
});
