// The path in the dialog for a folder.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const {wholeOf,partsOf,bare,asFolder,above} = createRequire(import.meta.url)('../src/folders/paths.js');

test('a typed text becomes a whole path',() => {
  const paths = {'':'~/','~':'~/',dev:'~/dev','~/dev':'~/dev',' /srv ':'/srv','C:\\dev':'C:\\dev'};
  for (const [text,path] of Object.entries(paths)) assert.equal(wholeOf(text),path);
});

test('the last name filters the folder before it',() => {
  assert.deepEqual(partsOf('~/dev/ci'),{folder:'~/dev/',start:'ci'});
  assert.deepEqual(partsOf('C:\\dev\\'),{folder:'C:\\dev\\',start:''});
});

test('a folder has one line at its end in the field and none as a choice',() => {
  for (const [field,choice] of [['~/','~'],['/srv/','/srv'],['/','/'],['C:\\','C:\\'],['C:\\dev\\','C:\\dev']]) {
    assert.equal(bare(field),choice);
    assert.equal(asFolder(choice),field);
  }
});

test('the way up ends at the top of the disk',() => {
  assert.equal(above('~/dev/shop/','/home/user/dev/shop'),'~/dev/');
  assert.equal(above('~/dev/','/home/user/dev'),'~/');
  assert.equal(above('~/','/home/user'),'/home/');
  assert.equal(above('/home/','/home'),'/');
  assert.equal(above('/','/'),'');
  assert.equal(above('C:\\dev\\','C:\\dev'),'C:\\');
  assert.equal(above('C:\\','C:\\'),'');
});
