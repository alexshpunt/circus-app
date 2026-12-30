// What the tooltip of a link says (src/links/where.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load-modules.mjs';

const {whereTo,setPlace} = load('links/where');
const chat = {},answer = {parentElement:chat},document = {parentElement:chat};
setPlace(chat,() => ({folder:'/home/ada/shop'}));
setPlace(document,() => ({folder:'/home/ada/shop',name:'docs/plan.md'}));
const at = (href,element = answer) => whereTo(href,element);

test('the site stands out, and its name cannot pass for another one',() => {
  assert.deepEqual(at('https://example.com/a?b=1#c'),['https://','example.com','/a?b=1#c']);
  assert.deepEqual(at('https://example.com'),['https://','example.com','']);
  assert.deepEqual(at('https://bank.example@evil.example/login'),['https://bank.example…@','evil.example','/login']);
  assert.equal(at('https://b\u0430nk.example/')[1],'xn--bnk-6cd.example');
  assert.deepEqual(at('http://localhost:3000/x'),['http://','localhost:3000','/x']);
});
test('a path is readable, but has no hidden signs',() => {
  assert.equal(at('https://example.com/%D0%B4%D0%B0')[2],'/да');
  assert.equal(at('https://example.com/a%E2%80%AEb')[2],'/a%E2%80%AEb');
  assert.equal(at('https://example.com/100%')[2],'/100%');
  assert.equal(at('https://example.com/' + 'a'.repeat(900))[2].length,241);
});
test('a file has its full path',() => {
  assert.deepEqual(at('src/pay.js:12'),['/home/ada/shop/src/','pay.js',':12']);
  assert.deepEqual(at('src/pay.js#L7'),['/home/ada/shop/src/','pay.js',':7']);
  assert.deepEqual(at('../../../etc/passwd'),['/etc/','passwd','']);
  assert.deepEqual(at('/tmp/my%20file.png'),['/tmp/','my file.png','']);
  assert.deepEqual(at('~/notes.md'),['~/','notes.md','']);
  assert.deepEqual(at('other.md',document),['/home/ada/shop/docs/','other.md','']);
});
test('another address stays as it is',() => {
  assert.equal(at('mailto:ada@example.com').join(''),'mailto:ada@example.com');
  assert.equal(at('#part').join(''),'#part');
  assert.equal(at('//evil.example/x').join(''),'//evil.example/x');
});
test('a file of Windows has its full path in the form of Windows',() => {
  const chat = {},document = {};
  setPlace(chat,() => ({folder:'C:\\Мои проекты'}));
  setPlace(document,() => ({folder:'C:/Мои проекты',name:'docs/plan.md'}));
  assert.deepEqual(at('src/pay.js:12',chat),['C:\\Мои проекты\\src\\','pay.js',':12']);
  assert.deepEqual(at('C:%5CUsers%5Cada%5Cплан%20работы.md',chat),['C:\\Users\\ada\\','план работы.md','']);
  assert.deepEqual(at('../a.md',document),['C:\\Мои проекты\\','a.md','']);
  assert.deepEqual(at('D:/a.md:3',document),['D:\\','a.md',':3']);
});
test('a project in the home keeps its ~',() => {
  const chat = {};
  setPlace(chat,() => ({folder:'~/Мои проекты'}));
  assert.deepEqual(at('план%20работы.md',chat),['~/Мои проекты/','план работы.md','']);
  assert.deepEqual(at('../a.md',chat),['~/','a.md','']);
});
