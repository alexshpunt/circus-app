// The changes that Git tells: all kinds of them, without a change of the repository, and the comments that follow them.
// Run: node --test checks/changes-of-git.test.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createChanges } from '../src/real/changes.mjs';
import { Core } from '../src/real/core.mjs';
import { writeHc } from './lib/fake-hc.mjs';
import { createGitFolder, look, read } from './lib/git-folder.mjs';
import { load } from './load-modules.mjs';

const {toEdit} = load('changes/source'),{findRows} = load('changes/places');
const lines = (count,word = 'line') => Array.from({length:count},(_,n) => word + n + '\n').join('');

/** Runs with a repository, and gives its changes by path. */
async function within(files, work) {
  const own = createGitFolder(files);
  try {
    await work({...own,async told(more = {}) {
      const {files} = await own.changes({folder:own.folder,...more});
      return Object.fromEntries(files.map(file => [file.path,file]));
    }});
  } finally {
    own.remove();
  }
}
function filesIn(folder) {
  return Object.fromEntries(readdirSync(folder,{recursive:true,withFileTypes:true}).filter(entry => entry.isFile())
    .map(({parentPath,name}) => [join(parentPath,name),createHash('sha1').update(readFileSync(join(parentPath,name))).digest('hex')]));
}

test('tells changed, new, deleted and renamed files, also with odd names',() => within({'edit.js':lines(9),'gone.js':'a\nb\n','old.js':lines(5,'x'),'staged ü".js':lines(5,'y'),'keep.js':'k\n','plain.js':lines(5,'z')},async ({folder,git,write,told}) => {
  write('edit.js',lines(9).replace('line4','changed'));
  write('sub/new.js','one\ntwo\n');
  write('staged-new.js','s\n');
  git('add','staged-new.js');
  rmSync(join(folder,'gone.js'));
  // Without "git add" Git sees one file that went and one that came.
  renameSync(join(folder,'old.js'),join(folder,'fresh.js'));
  write('fresh.js',lines(5,'x') + 'more\n');
  renameSync(join(folder,'plain.js'),join(folder,'plain-moved.js'));
  git('mv','staged ü".js','moved ü".js');
  const files = await told();
  assert.deepEqual(Object.keys(files).sort(),['edit.js','fresh.js','gone.js','moved ü".js','plain-moved.js','staged-new.js','sub/new.js']);
  assert.ok(toEdit(files['plain-moved.js']).isSame);
  const edit = toEdit(files['edit.js']);
  assert.equal(edit.before,lines(9));
  assert.match(edit.after,/changed/);
  assert.equal(files['gone.js'].deleted,true);
  assert.equal(toEdit(files['gone.js']).before,'a\nb\n');
  assert.equal(files['fresh.js'].from,'old.js');
  assert.equal(toEdit(files['fresh.js']).before,lines(5,'x'));
  assert.equal(files['moved ü".js'].from,'staged ü".js');
  assert.ok(toEdit(files['moved ü".js']).isSame);
  assert.deepEqual(['sub/new.js','staged-new.js'].map(path => [toEdit(files[path]).before,toEdit(files[path]).after]),[['','one\ntwo\n'],['','s\n']]);
}));

test('changes nothing in the repository, also not its index',() => within({'a.txt':'a\n','b.png':Buffer.from([1,0]),'c.txt':'c\n','d "ü".txt':'d\n','e.txt':'e\n'},async ({folder,write,told}) => {
  write('a.txt','changed\n');
  write('d "ü".txt','changed\n');
  // Git would write the new times into its index.
  for (const name of ['b.png','c.txt','e.txt']) utimesSync(join(folder,name),1,1);
  write('new.txt','n\n');
  const before = filesIn(folder),files = await told(),after = filesIn(folder);
  assert.deepEqual(Object.keys(files),['a.txt','d "ü".txt','new.txt']);
  assert.match(files['d "ü".txt'].patch,/-d\n\+changed/);
  assert.deepEqual(Object.keys({...before,...after}).filter(path => before[path] !== after[path]),[]);
}));

test('sends the text of a file only once',() => within({'a.txt':'a\n','b.txt':'b\n'},async ({write,told}) => {
  write('a.txt','changed\n');
  write('b.txt','changed\n');
  write('new.txt','n\n');
  const first = await told(),known = Object.values(first).map(({stamp}) => stamp);
  write('b.txt','again\n');
  const next = await told({known});
  assert.deepEqual(Object.keys(next['a.txt']),['path','stamp']);
  assert.deepEqual(Object.keys(next['new.txt']),['path','stamp']);
  assert.match(next['b.txt'].patch,/\+again/);
}));

test('says what has no lines to show',() => within({'picture.png':Buffer.from([1,0,2]),'run.sh':'x\n','link':'text\n','long.txt':'start\n'},async ({folder,write,told}) => {
  write('picture.png',Buffer.from([1,0,3]));
  write('new.png',Buffer.from([4,0,3]));
  write('empty.txt','');
  chmodSync(join(folder,'run.sh'),0o755);
  rmSync(join(folder,'link'));
  symlinkSync('long.txt',join(folder,'link'));
  write('long.txt',lines(30_000));
  write('many.txt',lines(30_000));
  write('huge.txt','x'.repeat(2_000_000));
  const files = await told();
  assert.ok(files['picture.png'].binary);
  assert.deepEqual([files['new.png'].binary,files['new.png'].size,files['new.png'].bytes],[true,3,undefined]);
  assert.deepEqual([toEdit(files['empty.txt']).isSame,toEdit(files['empty.txt']).before],[true,'']);
  assert.ok(files['run.sh'].mode && toEdit(files['run.sh']).isSame);
  assert.deepEqual([files['long.txt'].large,files['long.txt'].added,files['long.txt'].patch],[true,30_000,undefined]);
  assert.ok(files['huge.txt'].large);
  assert.deepEqual([files['many.txt'].large,files['many.txt'].added],[true,30_000]);
  const link = toEdit(files.link);
  assert.deepEqual([link.before,link.after],['text\n','long.txt\n']);
}));

test('gives only the lines around a change of a long file',() => within({'long.js':lines(9000)},async ({write,told}) => {
  write('long.js',lines(9000).replace('line5000\n','changed\n'));
  const [part] = toEdit((await told())['long.js']).parts;
  assert.deepEqual([part.line,part.before.split('\n').length],[4998,8]);
}));

test('knows only the folder of the chat, and a repository without a commit',() => within({'top.txt':'t\n','app/in.txt':'i\n'},async ({folder,write,changes}) => {
  write('top.txt','changed\n');
  write('app/in.txt','changed\n');
  write('app/new.txt','n\n');
  mkdirSync(join(folder,'app/inner'));
  execFileSync('git',['init','-q'],{cwd:join(folder,'app/inner')});
  const {files} = await changes({folder:join(folder,'app')});
  assert.deepEqual(files.map(({path}) => path),['in.txt','new.txt']);
}).then(() => within(undefined,async ({write,git,told}) => {
  write('first.txt','1\n');
  write('added.txt','2\n');
  git('add','added.txt');
  assert.deepEqual(Object.keys(await told()),['added.txt','first.txt']);
})));

test('keeps each patch at its file, also with the settings of the user for submodules',() => within({'a.txt':'a\n','z.txt':'z\n'},async ({folder,git,write,told}) => {
  git('config','diff.submodule','log');
  mkdirSync(join(folder,'part'));
  git('update-index','--add','--cacheinfo',`160000,${git('rev-parse','HEAD').trim()},part`);
  write('z.txt','changed\n');
  const files = await told();
  assert.match(files.part.patch,/\+Subproject commit/);
  assert.match(files['z.txt'].patch,/\+changed/);
}));

test('shows a file with a conflict once',() => within({'a.txt':'a\n','z.txt':'z\n'},async ({write,git,commit,told}) => {
  git('checkout','-qb','other');
  write('a.txt','theirs\n');
  commit();
  git('checkout','-q','-');
  write('a.txt','ours\n');
  commit();
  assert.throws(() => git('merge','other'));
  write('z.txt','changed\n');
  const files = await told();
  assert.deepEqual(Object.keys(files),['a.txt','z.txt']);
  assert.match(files['a.txt'].patch,/\+theirs/);
  assert.match(files['z.txt'].patch,/\+changed/);
}));

test('asks Git on the machine of the folder, and knows a folder without Git',async () => {
  const plain = mkdtempSync(join(tmpdir(),'circus-plain-')),core = new Core({program:writeHc(plain),version:''});
  const far = createChanges({run:(folder,argv) => core.exec('far',folder,argv),look,read,home:() => plain});
  try {
    assert.deepEqual(await far({folder:'~'}),{isRepository:false});
    await within({'a.txt':'a\n'},async ({folder,write}) => {
      write('a.txt','ü\n');
      const {files} = await far({folder});
      assert.match(files[0].patch,/\+ü/);
    });
  } finally {
    rmSync(plain,{recursive:true});
  }
});

test('tells the changes of the worktree that the chat made',async () => {
  const home = mkdtempSync(join(tmpdir(),'circus-home-')),shared = createGitFolder({'a.txt':'a\n'},home),tree = join(home,'fix-cart');
  const ask = session => shared.changes({folder:shared.folder,session});
  const pathsOf = ({files}) => files.map(({path}) => path);
  try {
    shared.git('worktree','add','-q',tree);
    mkdirSync(join(home,'.circus'));
    shared.git('config','--file',join(home,'.circus/worktrees'),'chat.one.folder',tree);
    shared.write('a.txt','of another agent\n');
    writeFileSync(join(tree,'mine.txt'),'mine\n');
    const own = await ask('one');
    assert.equal(own.worktree,tree);
    assert.deepEqual(pathsOf(own),['mine.txt']);
    for (const session of ['two',undefined]) {
      const {worktree,...rest} = await ask(session);
      assert.equal(worktree,undefined);
      assert.deepEqual(pathsOf(rest),['a.txt']);
    }
    // The work is over, and its folder is gone.
    shared.git('worktree','remove','--force',tree);
    assert.deepEqual(pathsOf(await ask('one')),['a.txt']);
  } finally {
    shared.remove();
    rmSync(home,{recursive:true});
  }
});

const rowsOf = text => text.split('|').map((line,index) => ({index,kind:{'+':'added','-':'removed',' ':'same'}[line[0]],text:line.slice(1)}));
const mark = (rows,code,more) => ({anchor:{rows,...more},code,quote:code.slice(1)});

test('finds the lines of a comment again',() => {
  assert.deepEqual(findRows(rowsOf(' new| a|-b|+c'),mark([1],'-b')).rows,[2]);
  // The commit made it an unchanged line.
  assert.deepEqual(findRows(rowsOf(' a| c'),mark([2],'+c')).rows,[1]);
  assert.equal(findRows(rowsOf(' a|+d'),mark([2],'+c')),null);
  assert.equal(findRows(rowsOf(' b'),mark([0],'-b')),null);
  // Side by side the lines of the other side lie between those of the comment.
  assert.deepEqual(findRows(rowsOf(' x| a|-b|+c| d'),mark([0,2,3],' a\n+c\n d',{side:'new'})).rows,[1,3,4]);
  const words = {anchor:{rows:[1],start:4,end:9},code:'+pay(total)',quote:'total'};
  const {rows,start,end} = findRows(rowsOf('-pay(total)|+await pay(total)'),words);
  assert.deepEqual([rows,start,end],[[1],10,15]);
  assert.deepEqual([findRows(rowsOf(' a|+pay(total)'),words).start],[4]);
});

test('says that Git is missing, and passes on another failure',async () => {
  const fails = async () => { throw new Error('cannot start git: not found'); };
  const call = run => createChanges({run,look,read,home:() => '/home/ada'})({folder:'/shop'});
  await assert.rejects(call(fails),/has no Git\. Install it/);
  await assert.rejects(call(async (folder,argv) => argv.includes('--version') ? {code:0,stdout:'git version 2'} : fails()),/cannot start git/);
});
