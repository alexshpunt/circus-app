// Circus Core gets no update, or this computer has no host at first. The chats open as soon as a host answers.
// Run: node --test checks/core-update.test.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http2';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after, afterEach, beforeEach } from 'node:test';
import { Core } from '../src/real/core.mjs';
import { AgentHosts } from '../src/real/hosts.mjs';
import { writeHc } from './lib/fake-hc.mjs';

const LIMIT_MS = 10000,NEVER = 1e9;
const link = readFileSync(new URL('../src/real/link.js',import.meta.url),'utf8');
const connectAgents = new Function('window',link + ';return connectAgents')({});
const ANSWERS = {'/agents':[{id:'pi',name:'Pi'}],'/folders?within=':{home:'/home/user',folders:[]},'/settings':{settings:{},defaultPrompt:''}};

let folder;
const servers = [];
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(),'circus-update-'));
  writeHc(folder);
});
afterEach(() => rmSync(folder,{recursive:true}));
// The follow of the journal has no end of its own.
after(() => setImmediate(() => process.exit()));

/** Plays the agent host of this computer. */
async function startHost() {
  const server = createServer((request,response) => {
    if (request.url.startsWith('/journal')) return response.writeHead(200,{'circus-journal':'one'}).write(': caught up\n\n');
    const answer = ANSWERS[request.url];
    return answer ? response.end(JSON.stringify(answer)) : response.writeHead(404).end();
  });
  servers.push(server);
  await new Promise(done => server.listen(join(folder,'here'),done));
}
function openPage(options) {
  const hosts = new AgentHosts({core:new Core({program:join(folder,'circus'),version:'2',...options}),extensions:() => []});
  let take;
  const send = message => take(message);
  const agents = connectAgents({listen:receive => {take = receive;},post:message => hosts.receive(message,send)},7);
  hosts.open(send);
  return agents;
}
async function until(check) {
  for (const end = Date.now() + LIMIT_MS; Date.now() < end; await new Promise(done => setTimeout(done,10))) if (check()) return;
  assert.fail('It did not happen in time');
}
const put = name => writeFileSync(join(folder,name),''),take = name => rmSync(join(folder,name));
const countUpdates = () => readFileSync(join(folder,'updates'),'utf8').trim().split('\n').length;

test('the page works with the older core when the update fails, and the update comes later by itself',async () => {
  await startHost();
  put('no-release');
  const agents = openPage({repeat:50});
  await agents.opened;
  assert.equal(agents.agents()[0].name,'Pi');
  await until(() => agents.updateProblem() === 'cannot download the release');
  await until(() => countUpdates() > 2);
  take('no-release');
  await until(() => !agents.updateProblem());
  const count = countUpdates();
  await new Promise(done => setTimeout(done,300));
  assert.equal(countUpdates(),count,'an update after the one that worked');
});

/** The package that a release of Circus brings. The tar of Linux reads no ZIP, and the name tells it nothing. */
function bringCore(text) {
  const bundle = join(folder,'core.zip');
  writeFileSync(join(folder,'herdr-core'),text);
  execFileSync('tar',['-cf',bundle,'herdr-core'],{cwd:folder});
  return bundle;
}

test('the core that came with Circus is installed once, before a look into the web',async () => {
  await startHost();
  const bundle = bringCore('newer'),agents = openPage({bundle});
  await agents.opened;
  assert.equal(readFileSync(join(folder,'brought'),'utf8'),'newer');
  assert.equal(agents.updateProblem(),undefined);
  assert.ok(!existsSync(bundle),'the package is not needed any more');
});

for (const [name,spoil] of [['older than the installed one',() => bringCore('older')],['damaged',() => {
  const bundle = bringCore('newer');
  writeFileSync(bundle,'half a file');
  return bundle;
}]]) test(`a core that came with Circus and is ${name} changes nothing`,async () => {
  await startHost();
  const bundle = spoil(),agents = openPage({bundle});
  await agents.opened;
  assert.ok(!existsSync(join(folder,'brought')));
  assert.equal(countUpdates(),1);
  assert.equal(agents.updateProblem(),undefined);
  assert.ok(!existsSync(bundle));
});

test('the user starts the failed update again',async () => {
  await startHost();
  put('no-release');
  const agents = openPage({repeat:NEVER / 1000}),told = [];
  await agents.opened;
  await until(() => agents.updateProblem());
  assert.equal(countUpdates(),1);
  // The watcher also hears of other news, such as the machines.
  let last = agents.updateProblem();
  agents.watch(() => {
    if (agents.updateProblem() !== last) told.push(last = agents.updateProblem());
  });
  agents.updateCore();
  await until(() => told.length > 1);
  assert.deepEqual(told,[undefined,'cannot download the release']);
  take('no-release');
  agents.updateCore();
  await until(() => countUpdates() === 3);
  assert.equal(agents.updateProblem(),undefined);
});

test('the page does not wait for an update that hangs',async () => {
  await startHost();
  put('slow');
  const agents = openPage({patience:100});
  await agents.opened;
  assert.equal(agents.updateProblem(),undefined);
});

test('a core without the agent host needs the update, and the page opens after it',async () => {
  await startHost();
  put('no-release');
  put('no-agents');
  const agents = openPage();
  await assert.rejects(agents.opened,/cannot download the release/);
  take('no-release');
  take('no-agents');
  agents.connect();
  await agents.opened;
  assert.equal(agents.updateProblem(),undefined);
});

test('the page opens by itself when the host of this computer comes later',async () => {
  const agents = openPage(),brought = [];
  agents.whenOpen(() => brought.push(agents.home()));
  await assert.rejects(agents.opened,/No host on here/);
  await assert.rejects(agents.opened,/No host on here/);
  // A chat that opens now tells it too.
  assert.match(agents.failure().message,/No host on here/);
  await startHost();
  await agents.opened;
  assert.equal(agents.failure(),undefined);
  assert.equal(agents.agents()[0].name,'Pi');
  await until(() => brought.length);
  assert.deepEqual(brought,['/home/user']);
});
