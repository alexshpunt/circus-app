// Another program can open the archives that Circus makes.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
const zip = createRequire(import.meta.url)('../src/zip.js');

test('an archive has its files with their names and the time',async () => {
  const folder = mkdtempSync(join(tmpdir(),'zip-')),path = join(folder,'all.zip'),bytes = Uint8Array.from({length:70000},(_,index) => index % 251);
  try {
    const archive = await zip([{name:'src/größe.txt',content:'Hello\n'},{name:'a.bin',content:new Blob([bytes])},{name:'empty.txt',content:''}],new Date(2026,11,29,9,30,8));
    writeFileSync(path,Buffer.from(await archive.arrayBuffer()));
    const read = "import json,sys,zipfile\nz=zipfile.ZipFile(sys.argv[1])\nprint(json.dumps([z.testzip(),[[i.filename,i.file_size,list(i.date_time)] for i in z.infolist()],z.read('src/größe.txt').decode()]))";
    const time = [2026,12,29,9,30,8];
    assert.deepEqual(JSON.parse(execFileSync('python3',['-c',read,path])),[null,[['src/größe.txt',6,time],['a.bin',70000,time],['empty.txt',0,time]],'Hello\n']);
  } finally {
    rmSync(folder,{recursive:true});
  }
});
