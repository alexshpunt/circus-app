// What release-content.mjs finds in a file. Run: node --test checks/release-content.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { findPrivate } from './release-content.mjs';

const wide = text => Buffer.from(text,'utf16le');

test('a path with the name of an account is found, also in a program of Windows',() => {
  assert.deepEqual(findPrivate(Buffer.from('at /home/jsmith/work/app.cs')),['the path /home/jsmith']);
  assert.deepEqual(findPrivate(wide('C:\\Users\\jsmith\\app.pdb')),['the path C:\\Users\\jsmith']);
  assert.deepEqual(findPrivate(Buffer.from('/root/work/app')),['the path /root/work']);
});

test('an example and an ordinary text are no fault',() => {
  assert.deepEqual(findPrivate(Buffer.from('/home/ada/shop, C:/Users/Public and ask-questions-of-the-user-about-everything')),[]);
});

test('a secret is found, and the report does not repeat it',() => {
  const secret = 'ghp_' + 'a1'.repeat(18);
  assert.deepEqual(findPrivate(Buffer.from(`token=${secret}`)),['a secret that begins with ghp_a1']);
});
