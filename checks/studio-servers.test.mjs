// The programs of Creative Studio, as Circus starts them, with projects in a temporary folder.
// Run: node --test checks/studio-servers.test.mjs
import assert from 'node:assert/strict';
import {execFileSync,spawn} from 'node:child_process';
import {once} from 'node:events';
import {cp,mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {request} from 'node:http';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import test from 'node:test';

const ORIGIN = 'https://runner.invalid';
async function prepare(t, files) {
  const home = await mkdtemp(join(tmpdir(),'studio-'));
  const write = async (path, text) => {
    await mkdir(dirname(join(home,path)),{recursive:true});
    await writeFile(join(home,path),text);
  };
  for (const [path,text] of Object.entries(files)) await write(path,text);
  await cp(join(import.meta.dirname,'../src/built-in/creative-studio/server'),join(home,'server'),{recursive:true});
  // A studio with one viewer that answers what it was asked.
  await write('studio/viewers/anim/server.mjs',SERVER);
  t.after(() => rm(home,{recursive:true,force:true}));
  return {home,write,async start(name, ...words) {
    const program = spawn(process.execPath,[join(home,'server',name + '.mjs'),...words],{env:{...process.env,HOME:home,CIRCUS_PACKAGES:JSON.stringify({studio:join(home,'studio')})},stdio:['pipe','pipe','pipe']});
    t.after(() => program.kill());
    let complaint = '';
    program.stderr.on('data',text => {complaint += text});
    const first = await Promise.race([once(program.stdout,'data'),once(program,'close').then(() => {throw new Error(complaint)})]);
    return {program,address:String(first[0]).trim()};
  }};
}
const project = (kind, files) => JSON.stringify({creativeStudio:{kind,files}});
const SERVER = `import {createServer} from 'node:http';
createServer((request, response) => {
  if (request.headers.host !== 'localhost:' + process.env.PORT) return response.writeHead(403).end();
  if (request.url === '/events') return response.writeHead(200,{'Content-Type':'text/event-stream'}).write('data: 1\\n\\n');
  response.end([request.method,request.url,request.headers.origin === 'http://localhost:' + process.env.PORT,process.cwd().split('/').at(-1)].join(' '));
}).listen(process.env.PORT,'127.0.0.1',() => console.log('ready'));`;

/** The next list of works from a stream. */
async function listen(t, address) {
  const stop = new AbortController(),{body} = await fetch(address,{headers:{Origin:ORIGIN},signal:stop.signal});
  t.after(() => stop.abort());
  const reader = body.pipeThrough(new TextDecoderStream()).getReader();
  return async () => JSON.parse((await reader.read()).value.slice('data: '.length));
}

test('the works of each kind of project, by the folders of the sidebar',async t => {
  const {start,write} = await prepare(t,{
    'anim/package.json':project('anim','animations'),'anim/animations/idle.js':'','anim/animations/steps/walk.js':'','anim/animations/note.md':'',
    'model/package.json':project('3d','scenes'),'model/scenes/figure.js':'','model/scenes/figure/head.js':'',
    'picture/package.json':project('2d','scenes'),'picture/scenes/night/tower/scene.js':'','picture/scenes/night/tower/sky.js':'',
    'motion/package.json':project('motion','animations'),'motion/animations/sky/flight.js':'',
    'shop/package.json':'{"name":"shop"}','broken/package.json':'{'
  });
  const {address} = await start('assets','~/anim','~/anim/animations','~/model','~/picture','~/motion','~/shop','~/broken');
  const next = await listen(t,address),{projects,files} = await next();
  assert.deepEqual(projects,{'~/anim':'~/anim','~/anim/animations':'~/anim','~/model':'~/model','~/picture':'~/picture','~/motion':'~/motion'});
  assert.deepEqual(files.map(({tool,name,path,folders}) => [tool,name,path,folders]),[
    ['anim','idle','~/anim/animations/idle.js',[]],
    ['anim','walk','~/anim/animations/steps/walk.js',['~/anim/animations/steps']],
    ['3d','figure','~/model/scenes/figure.js',[]],
    ['2d','night/tower','~/picture/scenes/night/tower/scene.js',['~/picture/scenes/night']],
    ['motion','sky/flight','~/motion/animations/sky/flight.js',['~/motion/animations/sky']]
  ]);
  assert.deepEqual(files[2].files,['~/model/scenes/figure.js','~/model/scenes/figure/head.js']);

  // A new work comes without a question.
  await write('anim/animations/run.js','');
  assert.ok((await next()).files.some(({name}) => name === 'run'));
});

/** The first list after the search through all folders. */
async function searched(next) {
  for (;;) {
    const works = await next();
    if (works.isComplete) return works;
  }
}

test('projects in subfolders at any depth, without libraries, build output and hidden folders',async t => {
  const sound = {'package.json':project('sound','sounds'),'sounds/coin.js':''},at = folder => Object.fromEntries(Object.entries(sound).map(([path,text]) => [folder + '/' + path,text]));
  const {start} = await prepare(t,{
    'game/package.json':'{}',...at('game/a/b/c/d/e/audio'),...at('game/target/audio'),
    ...at('game/node_modules/audio'),...at('game/.cache/audio'),
    'game/core/target/CACHEDIR.TAG':'',...at('game/core/target/audio'),
    ...at('.hidden/audio')
  });
  // A folder in another one gives no work twice, and one that the user has in the sidebar counts also when it is hidden.
  const {address} = await start('assets','~/game','~/game/a/b','~/.hidden','~/gone'),{places,projects,files} = await searched(await listen(t,address));
  assert.deepEqual(files.map(({folder}) => folder).sort(),['~/.hidden/audio','~/game/a/b/c/d/e/audio','~/game/target/audio']);
  assert.deepEqual(projects,{});
  assert.equal(places['~/game/a/b'],'~/game/a/b');
});

test('only Circus reads the works',async t => {
  const {start} = await prepare(t,{'anim/package.json':project('anim','animations')}),{address} = await start('assets','~/anim');
  assert.equal((await fetch(address)).status,403);
  assert.equal((await fetch(address,{headers:{Origin:'https://example.com'}})).status,403);
  const asked = request(address,{headers:{Host:'example.com',Origin:ORIGIN}}).end(),[answer] = await once(asked,'response');
  assert.equal(answer.statusCode,403);
});

test('a viewer runs in the folder of the project at an own address, with its look and the comments of Circus',async t => {
  const {start} = await prepare(t,{'walks/package.json':project('anim','animations')});
  const {program,address} = await start('viewer','~/walks'),read = async (path, options) => (await fetch(address + path,options)).text();
  assert.match(address,/^http:\/\/localhost:\d+$/);
  assert.equal(await read('/some?x=1'),'GET /some?x=1 false walks');
  assert.equal(await read('/save',{method:'POST',body:'{}',headers:{Origin:address}}),'POST /save true walks');
  assert.equal(await read('/save',{method:'POST',body:'{}',headers:{Origin:'https://example.com'}}),'POST /save false walks');
  assert.match(await read('/studio/frame-page.js'),/export default/);
  assert.equal((await fetch(address + '/studio/viewer.css')).headers.get('content-type'),'text/css');
  const stop = new AbortController(),{body} = await fetch(address + '/events',{signal:stop.signal});
  assert.equal(new TextDecoder().decode((await body.getReader().read()).value),'data: 1\n\n');
  stop.abort();

  // The end of Circus.
  program.stdin.end();
  await once(program,'exit');
  await assert.rejects(read('/some'));
});

test('nothing runs for a folder that is no project',async t => {
  const {start} = await prepare(t,{'shop/package.json':'{}','shop/server.mjs':SERVER});
  await assert.rejects(start('viewer','~/shop'),/is not a project/);
});

test('the viewers look as Circus does',() => {
  execFileSync(process.execPath,[join(import.meta.dirname,'../tools/studio-look.mjs'),'--check']);
});
