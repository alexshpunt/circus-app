// Circus finds its core, also after the core moved from the former name to its own, and leaves an original Herdr Core alone.
// Run: node --test checks/core-place.test.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { afterEach, beforeEach } from 'node:test';

const isWindows = process.platform === 'win32';
let home;
beforeEach(() => {
  home = mkdtempSync(join(tmpdir(),'circus-place-'));
  mkdirSync(join(home,'bin'));
  writeFileSync(join(home,'.profile'),`PATH='${home}/bin':"$PATH"\n`);
});
afterEach(() => rmSync(home,{recursive:true}));

/** A core that answers with its version and names one machine, which is the word. */
function put(name, version, word) {
  const path = join(home,'bin',name);
  writeFileSync(path,`#!/bin/sh
case "$1" in
  --version) echo 'circus ${version}';;
  --json) echo '{"machines":[{"name":"${word}"}]}';;
  *) exit 2;;
esac\n`);
  chmodSync(path,0o755);
}
/** Runs the lines with a core that finds its program itself. */
function play(lines) {
  const script = `import { renameSync } from 'node:fs';import { Core } from '${new URL('../src/real/core.mjs',import.meta.url)}';
    const core = new Core({version:''}),said = [];const ask = async () => said.push(await core.machines().then(([{name}]) => name,({message}) => message));
    ${lines};console.log(JSON.stringify(said))`;
  const env = {...process.env,HOME:home,SHELL:'/bin/bash'};
  return JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',script],{env,encoding:'utf8'}));
}

test('the own name comes before the former one',{skip:isWindows},() => {
  put('herdr-core','0.1.23-fork.1.1','former');
  put('circus-core','0.1.23-fork.2.2','own');
  assert.deepEqual(play('await ask()'),['own']);
});

test('a core that moves during the work is found again',{skip:isWindows},() => {
  put('herdr-core','0.1.23-fork.1.1','moved');
  assert.deepEqual(play(`await ask();renameSync('${home}/bin/herdr-core','${home}/bin/circus-core');await ask()`),['moved','moved']);
});

test('an original Herdr Core is not Circus Core',{skip:isWindows},() => {
  put('herdr-core','0.1.24','theirs');
  assert.match(play('await ask()')[0],/It is not on this computer/);
});
