// The paths of Linux and of Windows in the page and in the server part (src/links/names.js).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as watcher from '../src/real/names.mjs';
import { load } from './load-modules.mjs';

const {plain,shown,isFull,nameOf,folderOf,inside,fromHome,withHome} = load('links/names');

test('a path of Windows has one form inside and its own form outside',() => {
  assert.equal(plain('c:\\Мои проекты\\план работы.md'),'C:/Мои проекты/план работы.md');
  assert.equal(shown('C:/Мои проекты/план работы.md'),'C:\\Мои проекты\\план работы.md');
  assert.equal(shown(plain('\\\\server\\shop\\a.md')),'//server/shop/a.md');
});
test('a path of Linux stays as it is, also with a backslash',() => {
  for (const path of ['/srv/a\\b.md','src/a.md','~/a b']) for (const change of [plain,shown]) assert.equal(change(path),path);
});
test('the page and the watcher have the same two forms',() => {
  for (const path of ['c:\\a b\\c','C:/a','C:','\\\\server\\a','/srv/a\\b','~/a','~\\a','c:a','a']) {
    assert.deepEqual([watcher.plain(path),watcher.shown(path),watcher.withHome(path,'C:/home')],[plain(path),shown(path),withHome(path,'C:/home')]);
  }
});
test('the parts of a path',() => {
  for (const [path,name,folder] of [['/srv/a.md','a.md','/srv'],['a.md','a.md',''],['/a','a',''],['src\\pay.js','pay.js','src'],
    ['C:\\Мои проекты\\','Мои проекты','C:'],['C:/shop/a b.md','a b.md','C:/shop'],['/','/','']]) {
    assert.equal(nameOf(path),name);
    assert.equal(folderOf(path),folder);
  }
  assert.deepEqual(['/a','C:\\a','C:/a','\\\\server\\a','a:b','src/a','~/a'].map(isFull),[true,true,true,true,false,false,false]);
});
test('a path in its project and in the home',() => {
  assert.equal(inside('C:\\shop\\src\\a.md','c:/shop'),'src/a.md');
  assert.equal(inside('/shopping/a.md','/shop'),'/shopping/a.md');
  assert.equal(inside('/shop/a.md',undefined),'/shop/a.md');
  assert.equal(fromHome('C:\\Users\\ada\\Мои проекты','C:/Users/ada'),'~/Мои проекты');
  assert.equal(fromHome('D:/work','C:/Users/ada'),'D:\\work');
  assert.equal(fromHome('/home/ada','/home/ada'),'~');
  assert.equal(withHome('~/$&','C:/Users/ada'),'C:/Users/ada/$&');
  assert.equal(withHome('~ada','/home/ada'),'~ada');
});
