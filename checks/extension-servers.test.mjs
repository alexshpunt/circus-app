// The servers of extensions: they start for the first user, end after the last one, and the app knows their addresses.
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { setTimeout as pause } from 'node:timers/promises';
import { createServers } from '../src/real/servers.mjs';

const SERVER = `import {createServer} from 'node:http';
createServer((req,res) => res.end(String(process.pid))).listen(0,'127.0.0.1',function () {console.log('http://localhost:' + this.address().port)});`;

async function prepare(t, source, options) {
  const folder = await mkdtemp(join(tmpdir(),'circus-servers-')),script = join(folder,'server.mjs'),told = [];
  await writeFile(script,source);
  const servers = createServers({tell:addresses => told.push(addresses),lingerMs:50,...options});
  t.after(() => {
    servers.end();
    return rm(folder,{recursive:true});
  });
  return {told,servers,open:(use, words) => servers.open({script,folder,words,use})};
}
const askPid = async address => Number(await (await fetch(address)).text());
const isAlive = pid => {
  try { return process.kill(pid,0); } catch { return false; }
};
async function waitForEnd(pid) {
  for (let i = 0; i < 250 && isAlive(pid); i++) await pause(20);
  assert.equal(isAlive(pid),false,'the server still runs');
}

test('two users share one server, and it ends after the last one',async t => {
  const {servers,open,told} = await prepare(t,SERVER);
  const [address,same] = await Promise.all([open('a'),open('b')]);
  assert.equal(address,same);
  assert.deepEqual(told,[[address]]);
  const pid = await askPid(address);
  servers.close('a');
  await pause(120);
  assert.equal(await askPid(address),pid);
  servers.close('b');
  await waitForEnd(pid);
  assert.deepEqual(told,[[address],[]]);
});

test('a user that comes back at once gets the same server',async t => {
  const {servers,open} = await prepare(t,SERVER),pid = await askPid(await open('a'));
  servers.close('a');
  assert.equal(await askPid(await open('a')),pid);
  await pause(120);
  assert.equal(isAlive(pid),true);
});

test('a server knows the folders of the packages',async t => {
  const {servers} = await prepare(t,SERVER),folder = await mkdtemp(join(tmpdir(),'circus-servers-')),script = join(folder,'server.mjs');
  t.after(() => rm(folder,{recursive:true}));
  await writeFile(script,SERVER.replace('String(process.pid)','process.env.CIRCUS_PACKAGES'));
  const address = await servers.open({script,folder,use:'a',packages:{studio:'/packages/studio'}});
  assert.deepEqual(await (await fetch(address)).json(),{studio:'/packages/studio'});
});

test('each list of words has a server of its own',async t => {
  const {servers,open} = await prepare(t,SERVER.replace('process.pid','process.argv.slice(2)'));
  const [one,two] = await Promise.all([open('a',['one','more']),open('b',['two'])]),read = async address => (await fetch(address)).text();
  assert.deepEqual([await read(one),await read(two)],['one,more','two']);
  servers.close('a');
  await pause(120);
  await assert.rejects(read(one));
  assert.equal(await read(two),'two');
});

test('a window that says nothing more does not keep the server',async t => {
  // The lease begins with the call, so the start of the program must fit into it, also on a busy computer.
  const {open} = await prepare(t,SERVER,{leaseMs:2000});
  await waitForEnd(await askPid(await open('a')));
});

test('a server that fails tells why, and the next user starts it again',async t => {
  const {open,told} = await prepare(t,`console.error('No scenes here');process.exit(1);`);
  await assert.rejects(open('a'),/ended\. No scenes here/);
  await assert.rejects(open('a'),/No scenes here/);
  assert.deepEqual(told,[]);
});

test('only an address of this computer goes to the app',async t => {
  const {open,told} = await prepare(t,`console.log('http://example.com');setInterval(() => {},1000);`);
  await assert.rejects(open('a'),/must be its address/);
  assert.deepEqual(told,[]);
});
