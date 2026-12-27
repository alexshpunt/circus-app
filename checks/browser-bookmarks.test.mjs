// The store of the bookmarks, in SQLite as in the Windows app: exact addresses, long life, search and suggestions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const openDatabase = require('./lib/extension-database.cjs');
const createHistory = require('../src/built-in/browser/history.js');
const DAY = 24 * 60 * 60 * 1000, START = Date.UTC(2026,5,1,12);

function start(file) {
  const database = openDatabase(file),clock = {now:START},history = createHistory(database,() => clock.now);
  return {
    history,database,clock,bookmarks:history.bookmarks,
    saved:async options => (await history.bookmarks.list({limit:100,...options})).map(({url}) => url),
    suggested:async text => (await history.suggest(text)).pages.map(({url,isSaved}) => (isSaved ? '* ' : '') + url)
  };
}
const SHOP = {url:'https://shop.example/',title:'Lantern Shop'},NEWS = {url:'https://news.example/',title:'News of the harbor'};
const LINK = {url:'https://files.example/open?token=k3J9sPq2LmZx81Vb&view=all#part-2',title:'Plans'};

test('keeps the exact address, also after a restart',async () => {
  const folder = mkdtempSync(join(tmpdir(),'bookmarks-')),file = join(folder,'browser.db');
  try {
    const first = start(file);
    await first.bookmarks.add(LINK);
    await first.bookmarks.add(SHOP);
    await first.database.close?.();
    const next = start(file);
    assert.deepEqual(await next.saved(),[SHOP.url,LINK.url]);
    assert.ok(await next.bookmarks.has(LINK.url));
    assert.ok(!await next.bookmarks.has('https://files.example/open'));
    await next.database.close?.();
  } finally {
    rmSync(folder,{recursive:true,force:true});
  }
});

test('saves a page once and removes it',async () => {
  const {bookmarks,saved} = start();
  await bookmarks.add(SHOP);
  await bookmarks.add(NEWS);
  await bookmarks.add({...SHOP,title:'Another title'});
  assert.deepEqual(await saved(),[NEWS.url,SHOP.url]);
  await bookmarks.remove(SHOP.url);
  assert.deepEqual(await saved(),[NEWS.url]);
  assert.ok(!await bookmarks.has(SHOP.url));
});

test('stays without the history',async () => {
  const {history,bookmarks,clock,saved,suggested} = start();
  await history.record(SHOP.url,SHOP.title);
  await bookmarks.add(SHOP);
  await history.clear();
  assert.deepEqual(await saved(),[SHOP.url]);
  await history.record(SHOP.url,SHOP.title);
  clock.now += 400 * DAY;
  await history.record(NEWS.url,NEWS.title);
  assert.deepEqual((await history.list({limit:10})).map(({url}) => url),[NEWS.url]);
  assert.deepEqual(await suggested('lantern'),['* ' + SHOP.url]);
});

test('lists the newest first, in parts, by title and address',async () => {
  const {bookmarks,saved} = start();
  for (let index = 1; index <= 5; index++) await bookmarks.add({url:`https://site${index}.example/`,title:index % 2 ? 'Odd Größe' : ''});
  const [first,second] = await bookmarks.list({limit:2});
  assert.deepEqual([first.url,second.url],['https://site5.example/','https://site4.example/']);
  assert.deepEqual(await saved({after:second}),['https://site3.example/','https://site2.example/','https://site1.example/']);
  assert.deepEqual(await saved({search:'GRÖSSE site3'}),[]);
  assert.deepEqual(await saved({search:'GRÖßE site3'}),['https://site3.example/']);
  assert.deepEqual(await saved({search:'site4'}),['https://site4.example/']);
  assert.deepEqual(await saved({search:'%'}),[]);
});

test('suggests bookmarks above visited pages, also without a visit',async () => {
  const {history,bookmarks,suggested} = start();
  for (let time = 0; time < 9; time++) await history.record('https://shop.example/cart','Cart of lanterns');
  await bookmarks.add({url:'https://news.example/lanterns',title:'Lanterns light the harbor'});
  assert.deepEqual(await suggested('lantern'),['* https://news.example/lanterns','https://shop.example/cart']);
});

test('a page is one suggestion, with its bookmark',async () => {
  const {history,bookmarks,suggested} = start();
  await history.record(LINK.url.split('#')[0],LINK.title);
  await bookmarks.add(LINK);
  assert.deepEqual(await suggested('plans'),['* ' + LINK.url]);
  // Shift+Delete in the list: the visits go, the bookmark stays.
  const {pages:[{page}]} = await history.suggest('plans');
  await history.remove(page);
  assert.deepEqual(await history.list({limit:10}),[]);
  assert.deepEqual(await suggested('plans'),['* ' + LINK.url]);
});

test('a visited bookmark stands first among hundreds of newer ones',async () => {
  const {history,bookmarks,suggested} = start();
  await bookmarks.add({url:'https://shop.example/',title:'Harbor shop'});
  await history.record('https://shop.example/','Harbor shop');
  for (let index = 0; index < 250; index++) await bookmarks.add({url:`https://saved${index}.example/`,title:'Harbor'});
  assert.equal((await suggested('harbor'))[0],'* https://shop.example/');
});

test('many bookmarks leave room for visited pages',async () => {
  const {history,bookmarks,suggested} = start();
  for (let index = 0; index < 20; index++) await bookmarks.add({url:`https://saved${index}.example/`,title:'Harbor'});
  for (let index = 0; index < 20; index++) for (let time = 0; time < 5; time++) await history.record(`https://visited${index}.example/`,'Harbor');
  const pages = await suggested('harbor');
  assert.equal(pages.length,8);
  assert.ok(pages.slice(0,4).every(page => page.startsWith('* ')));
  assert.ok(pages.slice(4).every(page => !page.startsWith('* ')));
});
