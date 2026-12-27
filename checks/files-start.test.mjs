// The start of a real program: it stays open, and a program that is not there says so.
// Run: node --test checks/files-start.test.mjs
import assert from 'node:assert/strict';
import { chmod, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createPrograms } from '../src/real/programs.mjs';

test('does not wait for the program of the user', async t => {
  const root = await mkdtemp(join(tmpdir(),'circus-start-')),{PATH} = process.env,file = join(root,'a plan.md');
  t.after(async () => {
    process.env.PATH = PATH;
    await rm(root,{recursive:true});
  });
  await writeFile(join(root,'code'),`#!/bin/sh\necho "$1" > '${root}/opened'\nexec sleep 3\n`);
  await chmod(join(root,'code'),0o755);
  process.env.PATH = `${root}:${PATH}`;
  const files = createPrograms(),at = Date.now();
  await files.open({file,app:'VS Code'});
  assert.ok(Date.now() - at < 2000);
  let opened;
  for (let tries = 0;!opened && tries < 100;tries++) {
    await new Promise(next => setTimeout(next,20));
    opened = await readFile(join(root,'opened'),'utf8').catch(() => '');
  }
  assert.equal(opened,file + '\n');
  await assert.rejects(files.open({file,app:'Zed'}),/Cannot start zed/);
});
