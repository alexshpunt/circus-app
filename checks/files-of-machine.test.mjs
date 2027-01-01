// The page looks at the files of a machine through the agent host there.
// Run: node --test checks/files-of-machine.test.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http2';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after, beforeEach } from 'node:test';
import { Core } from '../src/real/core.mjs';
import { AgentHosts } from '../src/real/hosts.mjs';
import { writeHc } from './lib/fake-hc.mjs';

const MB = 1024 * 1024;
const FILM = Buffer.from(Array.from({length:MB + 3},(_,index) => index % 251));
const PROJECT = '/home/user/dev/my shop';
/** The disk of the machine. The text of a file is its content. */
const DISK = {'src/pay.js':'pay','odd:12':'odd','film.mp4':FILM,'empty.txt':''};
const FOLDER = {kind:'folder',path:PROJECT,entries:[{name:'src',folder:true},{name:'odd:12',folder:false}]};
const NAMES = {names:['film.mp4','src/pay.js'],cut:false};

const root = mkdtempSync(join(tmpdir(),'circus-machine-'));
let folder;
beforeEach(() => {
  folder = mkdtempSync(join(root,'test-'));
  writeHc(folder);
});
after(() => rmSync(root,{recursive:true}));
// The follow of the journal has no end of its own.
after(() => setImmediate(() => process.exit()));

function serveFile({pathname,searchParams}, {range}, response) {
  const path = searchParams.get('path'),within = searchParams.get('within');
  if (pathname === '/branch') return response.end(JSON.stringify({branch:path === '~/dev/my shop' ? 'fix/pay' : null}));
  const deny = (status,text) => response.writeHead(status).end(text);
  if (path === 'secret') return deny(403,'secret: Permission denied');
  if (!['~/dev/my shop',PROJECT].includes(within)) return deny(404,'No folder ' + within);
  if (pathname === '/files/names') return response.end(JSON.stringify(NAMES));
  if (path === '') return response.end(JSON.stringify(FOLDER));
  if (path === 'src') return response.end(JSON.stringify({kind:'folder',path:PROJECT + '/src',entries:[]}));
  const content = DISK[path];
  if (content === undefined) return deny(404,path + ': No such file');
  const {length:size} = content;
  if (pathname === '/files') return response.end(JSON.stringify({kind:'file',path:`${PROJECT}/${path}`,size,modified:5}));
  const [from,to] = range.slice('bytes='.length).split('-').map(Number);
  if (from >= size) return response.writeHead(416,{'content-range':`bytes */${size}`}).end();
  const last = Math.min(to,size - 1);
  response.writeHead(206,{'content-range':`bytes ${from}-${last}/${size}`}).end(content.slice(from,last + 1));
}
/** hasFiles: an older host does not know the files. */
async function startHost(machine, {hasFiles = true} = {}) {
  const answers = {'/agents':[],'/folders?within=':{home:'/home/user',folders:[]},'/settings':{settings:{}}};
  const server = createServer((request,response) => {
    if (answers[request.url]) return response.end(JSON.stringify(answers[request.url]));
    if (request.url.startsWith('/journal')) return response.writeHead(200,{'circus-journal':machine}).write(': caught up\n\n');
    if (hasFiles) return serveFile(new URL(request.url,'http://host'),request.headers,response);
    response.writeHead(404).end();
  });
  await new Promise(done => server.listen(join(folder,machine),done));
}
/** Returns what asks for a file of the machine as the page does. */
async function connectPage(machine) {
  const started = [],programs = {
    facts:() => ({runs:false,editors:['Zed']}),
    async open(request) {started.push(request)}
  };
  const hosts = new AgentHosts({core:new Core({program:join(folder,'circus'),version:''}),programs,extensions:() => []});
  await hosts.join(() => {});
  if (machine) await hosts.receive({op:'connect',machine},() => {});
  const ask = (action,request) => new Promise((resolve,reject) => {
    const file = {action,folder:'~/dev/my shop',...request};
    hosts.receive({op:'file',id:'1',machine,file},({op,result,message}) => op === 'done' ? resolve(result) : reject(new Error(message)));
  });
  return {ask,started};
}

test('finds a file by the name that the agent wrote, and the programs only on this computer',async () => {
  await Promise.all([startHost('here'),startHost('far')]);
  const {ask} = await connectPage(),far = await connectPage('far');
  const pay = {path:PROJECT + '/src/pay.js',folder:false,size:3,modified:5,line:undefined,project:PROJECT};
  assert.deepEqual(await ask('find',{name:'src/pay.js'}),{...pay,runs:false,editors:['Zed']});
  assert.deepEqual(await far.ask('find',{name:'src/pay.js:12:3'}),{...pay,line:12});
  assert.equal((await ask('find',{name:'src/pay.js:12-20'})).line,12);
  assert.equal((await ask('find',{name:'odd:12'})).path,PROJECT + '/odd:12');
  assert.equal((await ask('find',{name:'src'})).folder,true);
  assert.equal(await ask('find',{name:'src/gone.js'}),null);
});

test('opens a file in a program only on this computer',async () => {
  await Promise.all([startHost('here'),startHost('far')]);
  const here = await connectPage(),far = await connectPage('far');
  await here.ask('open',{file:'/a.md',app:'Zed'});
  assert.deepEqual(here.started.map(({file,app}) => [file,app]),[['/a.md','Zed']]);
  await assert.rejects(far.ask('open',{file:'/a.md'}),/another machine/);
  assert.deepEqual(far.started,[]);
});

test('shows a folder and the names in the whole project',async () => {
  await startHost('here');
  const {ask} = await connectPage();
  assert.deepEqual(await ask('look',{path:''}),FOLDER);
  assert.deepEqual(await ask('look',{path:'film.mp4'}),{kind:'file',path:PROJECT + '/film.mp4',size:FILM.length,modified:5});
  assert.equal(await ask('look',{path:'gone.js'}),null);
  assert.deepEqual(await ask('names'),NAMES);
});

test('tells the branch of a folder, and nothing on a machine with an older host',async () => {
  await Promise.all([startHost('here'),startHost('far',{hasFiles:false})]);
  const {ask} = await connectPage(),far = await connectPage('far');
  assert.equal(await ask('branch'),'fix/pay');
  assert.equal(await ask('branch',{folder:'~'}),null);
  assert.equal(await far.ask('branch'),null);
});

test('reads a large file in parts',async () => {
  await Promise.all([startHost('here'),startHost('far')]);
  const {ask} = await connectPage('far'),parts = [];
  for (let from = 0,size = 1; from < size;) {
    const part = await ask('read',{path:'film.mp4',from}),bytes = Buffer.from(part.data,'base64');
    parts.push(bytes);
    from += bytes.length;
    ({size} = part);
  }
  assert.equal(parts.length,2);
  assert.ok(Buffer.concat(parts).equals(FILM));
  // The file can get shorter or go away between two parts.
  assert.deepEqual(await ask('read',{path:'empty.txt',from:0}),{data:'',size:0});
  assert.equal(await ask('read',{path:'gone.js',from:0}),null);
});

test('tells why a file cannot show',async () => {
  await Promise.all([startHost('here'),startHost('far',{hasFiles:false})]);
  const {ask} = await connectPage(),far = await connectPage('far');
  await assert.rejects(ask('look',{path:'secret'}),/Permission denied/);
  await assert.rejects(ask('read',{path:'secret',from:0}),/Permission denied/);
  await assert.rejects(far.ask('look',{path:''}),/circus machine update far/);
});

test('says that the host of this computer is too old',async () => {
  await startHost('here',{hasFiles:false});
  const {ask} = await connectPage();
  await assert.rejects(ask('look',{path:''}),/of this computer is too old/);
});
