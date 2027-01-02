// The checks that a change selects, on commits of the past that broke a check and on a small checkout.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,mkdirSync,mkdtempSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readChanges} from './lib/changes.mjs';
import {selectChecks} from './lib/selection.mjs';

const root = fileURLToPath(new URL('../',import.meta.url));
const git = (...args) => execFileSync('git',args,{cwd:root,maxBuffer:2 ** 30,stdio:['ignore','pipe','pipe']});

function makeFolder(t) {
  const folder = mkdtempSync(path.join(tmpdir(),'circus-selection-'));
  t.after(() => rmSync(folder,{recursive:true,force:true}));
  return folder;
}

/** The selection for a commit of the past, without the changes of the check itself: these select it anyway. */
async function selectFor(t,from,to,broken) {
  const folder = makeFolder(t);
  execFileSync('tar',['-x','-C',folder],{input:git('archive',to)});
  return selectChecks(folder,readChanges(root,from,to).filter(({file}) => file !== `checks/${broken}.cjs`));
}

// Each of these broke the check in CI or left it broken for the first run of CI.
const breaks = [
  ['The tab Terminals got another name','b96ce20','a96b5c4','app-page'],
  ['The questions failed in a new chat','3ee4226^','3ee4226','app-page'],
  ['A chat turned green by the word of its agent','4bc7ffd^','4bc7ffd','helpers'],
  ['The user got own terminals','580bb5b^','580bb5b','agent-terminals'],
  ['Circus got two more extensions','aa5c0f2^','aa5c0f2','extension-pages']
];
// A copy for the check machine has no history. CI has it, so there a missing commit is a failure.
const hasHistory = process.env.CI || existsSync(root + '.git');
for (const [what,from,to,broken] of breaks) {
  test(`${what}: ${broken} is selected`,{skip:!hasHistory && 'This copy has no history'},async t => {
    const {checks} = await selectFor(t,from,to,broken);
    assert.ok(checks.includes(broken),`${to} selects only ${checks.join(', ')}`);
  });
}

test('A small change of one part selects less than 10 checks',{skip:!hasHistory && 'This copy has no history'},async t => {
  const {checks,unknown} = await selectFor(t,'86d35c9^','86d35c9');
  assert.ok(checks.includes('questions') && checks.length < 10,checks.join(', '));
  assert.deepEqual(unknown,[]);
});

/** A checkout with two parts of the page, a host and four checks. */
function makeCheckout(t) {
  const folder = makeFolder(t);
  for (const [file,text] of Object.entries({
    'src/assemble.mjs':`export function assemble(read) {return read('lamp.js') + read('shelf.js') + read('zz.js')}
      export const assembleApp = assemble;`,
    'src/example.json':'{}',
    'src/lamp.js':"const lamp = document.querySelector('.lamp-switch');",
    'src/shelf.js':"const shelf = document.querySelector('.book-shelf');",
    'src/zz.js':'let a;',
    'src/host.mjs':'export const answer = 42;',
    'src/lost.mjs':'export const nobody = 0;',
    'docs/source-map.md':'## Lamp\n\n- [code](../src/lamp.js)\n- [check](../checks/evening.cjs)\n',
    'checks/lib/machine-room.cjs':"import('../../src/host.mjs');",
    'checks/live.cjs':'open();',
    'checks/run.mjs':"await import('./lib/start.mjs');",
    'checks/lib/start.mjs':'start();',
    'checks/shelf.cjs':"page.locator('.book-shelf').click();",
    'checks/evening.cjs':"page.locator('.moon').click();",
    'checks/host.cjs':"require('./lib/machine-room.cjs');"
  })) {
    mkdirSync(path.dirname(path.join(folder,file)),{recursive:true});
    writeFileSync(path.join(folder,file),text);
  }
  return folder;
}
const change = (file,text = 'x') => ({file,text});

test('A part of the page selects the checks that share its names, its part of the source map, and the whole page',async t => {
  const folder = makeCheckout(t);
  assert.deepEqual((await selectChecks(folder,[change('src/shelf.js',"querySelector('.book-shelf')")])).checks,['live','shelf']);
  assert.deepEqual((await selectChecks(folder,[change('src/lamp.js')])).checks,['evening','live']);
});

test('A program selects the checks that load it through other files',async t => {
  const folder = makeCheckout(t);
  assert.deepEqual((await selectChecks(folder,[change('src/host.mjs')])).checks,['host']);
  assert.deepEqual((await selectChecks(folder,[change('checks/evening.cjs')])).checks,['evening']);
  assert.deepEqual((await selectChecks(folder,[change('checks/lib/start.mjs')])).checks,['live']);
});

test('A source that no check knows is named and selects all checks',async t => {
  const folder = makeCheckout(t);
  for (const file of ['src/zz.js','src/lost.mjs']) {
    const {checks,unknown} = await selectChecks(folder,[change(file)]);
    assert.deepEqual([checks,unknown],[['evening','host','live','shelf'],[file]]);
  }
});

test('A document and the generated page select nothing',async t => {
  const {checks,unread} = await selectChecks(makeCheckout(t),[change('docs/menus.md'),change('prototype.html')]);
  assert.deepEqual([checks,unread],[[],['docs/menus.md']]);
});

test('The changes of a checkout have its commits, its edits and its new files',t => {
  const folder = makeFolder(t),own = (...args) => execFileSync('git',['-c','user.name=Ada','-c','user.email=ada@example.com',...args],{cwd:folder,stdio:['ignore','pipe','ignore']});
  own('init','-q');
  own('config','diff.mnemonicPrefix','true');
  writeFileSync(path.join(folder,'kept.js'),'old();\n');
  own('add','.');
  own('commit','-qm','Start');
  writeFileSync(path.join(folder,'kept.js'),'new();');
  writeFileSync(path.join(folder,'my notes.js'),'added();\n');
  symlinkSync(tmpdir(),path.join(folder,'node_modules'));
  assert.deepEqual(readChanges(folder,'HEAD').map(({file,text}) => [file,text.trim()]),[['kept.js','old();\nnew();'],['my notes.js','added();']]);
});
