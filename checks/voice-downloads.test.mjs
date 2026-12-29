// The download of a model that runs on this computer, from a server of the check.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {after,beforeEach,test} from 'node:test';

const home = mkdtempSync(join(tmpdir(),'circus-downloads-'));
process.env.XDG_DATA_HOME = home;
const {FOLDER,cancel,download,list,pathOf,remove} = await import('../src/built-in/voice/core-downloads.ts');

const MB = 1e6,bytes = Buffer.alloc(3*MB,'a');
// A slow file stops in the middle until the check lets it go on.
let goOn;
const server = createServer(async (request,response) => {
  if (request.url === '/none') return response.writeHead(404).end();
  if (request.url === '/slow') {
    response.write(bytes.subarray(0,MB));
    await new Promise(resolve => {goOn = resolve});
    response.end(bytes.subarray(MB));
  } else response.end(bytes);
}).listen(0,'127.0.0.1');
await new Promise(resolve => server.on('listening',resolve));
const part = (file,path = '/file',sha256 = createHash('sha256').update(bytes).digest('hex')) =>
  ({file,bytes:bytes.length,sha256,url:`http://127.0.0.1:${server.address().port}${path}`});
const model = given => ({id:'model',name:'Model',about:'',parts:[part('a'),part('b')],...given});
const stateOf = async model => (await list([model]))[0];
async function loaded(model,megabytes) {
  for (let tries = 0; tries < 100; tries++) {
    if ((await stateOf(model)).loaded === megabytes) return;
    await new Promise(resolve => setTimeout(resolve,20));
  }
  assert.equal((await stateOf(model)).loaded,megabytes);
}

beforeEach(() => rmSync(FOLDER,{recursive:true,force:true}));
after(() => {
  server.closeAllConnections();
  server.close();
  rmSync(home,{recursive:true});
});

test('a model gets its files and its program, and goes away whole',async () => {
  const whole = model({program:{bytes:MB,async install(folder) {writeFileSync(join(folder,'program'),'')}}});
  assert.deepEqual(await stateOf(whole),{id:'model',name:'Model',about:'',megabytes:7,isReady:false});
  await download(whole);
  assert.ok((await stateOf(whole)).isReady);
  assert.deepEqual(['a','b','program'].map(name => existsSync(join(pathOf(whole),name))),[true,true,true]);
  await remove(whole);
  assert.ok(!(await stateOf(whole)).isReady);
});

test('a model of one file is this file',async () => {
  const single = model({file:'model.gguf',parts:[part('model.gguf')]});
  await download(single);
  assert.equal(readFileSync(join(FOLDER,'model.gguf')).length,bytes.length);
});

test('a download shows how far it is, and a cancelled one leaves nothing',async () => {
  const slow = model({parts:[part('a'),part('b','/slow')]}),done = download(slow);
  await loaded(slow,4);
  await assert.rejects(download(slow),{kind:'busy'});
  await cancel(slow);
  goOn();
  await done;
  assert.deepEqual([(await stateOf(slow)).isReady,(await stateOf(slow)).loaded],[false,undefined]);
});

test('a cancelled download does not touch the next one',async () => {
  const slow = model({parts:[part('a','/slow')]}),first = download(slow);
  await loaded(slow,1);
  await cancel(slow);
  const endFirst = goOn,second = download(slow);
  await loaded(slow,1);
  endFirst();
  await first;
  await loaded(slow,1);
  goOn();
  await second;
  assert.ok((await stateOf(slow)).isReady);
});

test('a damaged file, a missing one and a failed program leave nothing',async () => {
  const fails = {bytes:0,install:async () => {throw new Error('no space')}};
  for (const broken of [model({parts:[part('a','/file','0')]}),model({parts:[part('a','/none')]}),model({program:fails})]) {
    await assert.rejects(download(broken),{kind:'download_failed'});
    assert.ok(!existsSync(join(FOLDER,'model.part')) && !existsSync(pathOf(broken)));
  }
});
