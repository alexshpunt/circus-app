// What the page of the MCP servers gets from Circus Core, and what it does with a login.
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load-modules.mjs';

const createClient = load('mcp/client');
const server = values => ({id:'a',name:'web',state:'ready',url:null,...values});

function start(answer) {
  const asked = [],opened = [];
  let changed;
  const client = createClient({
    openPage:url => opened.push(url),watch(run) { changed = run; return () => {}; },
    async ask({method,path,body}) {
      asked.push(`${method} ${path}`);
      return answer({method,path,body}) ?? {status:200,body:path === '/mcp/found' ? {servers:[]} : {}};
    }
  });
  const news = () => new Promise(resolve => { const stop = client.watch(() => { stop(); resolve(); }); changed(); });
  return {client,asked,opened,news};
}

test('the window that starts a login opens its page once',async () => {
  let now = server({state:'waiting'});
  const one = start(({path,method}) => method === 'GET' && path === '/mcp' ? {status:200,body:{servers:[now]}} : undefined);
  await one.client.login('a');
  assert.deepEqual(one.opened,[]);
  now = server({state:'waiting',url:'https://login.example.com'});
  await one.news();
  await one.news();
  assert.deepEqual(one.opened,['https://login.example.com']);

  const other = start(({path}) => path === '/mcp' ? {status:200,body:{servers:[now]}} : undefined);
  await other.news();
  assert.deepEqual(other.opened,[]);
});

test('an answer from before the login does not end the wait for its page',async () => {
  let now = server({state:'login'}),release;
  const held = new Promise(resolve => { release = resolve; });
  const {client,opened,news} = start(({path,method}) => method === 'POST' ? held.then(() => ({status:200,body:{}}))
    : path === '/mcp' ? {status:200,body:{servers:[now]}} : undefined);
  const login = client.login('a');
  await news();
  now = server({state:'waiting',url:'https://login.example.com'});
  release();
  await login;
  assert.deepEqual(opened,['https://login.example.com']);
});

test('a refused change tells the reason and reads the list again',async () => {
  const {client,asked} = start(({method,path}) => method === 'POST' ? {status:400,body:{error:'The server is not in the list any more.'}}
    : path === '/mcp' ? {status:200,body:{servers:[]}} : undefined);
  await assert.rejects(client.turn('a',true),/not in the list any more/);
  assert.deepEqual(asked,['POST /mcp/a','GET /mcp','GET /mcp/found']);
});

test('an old Circus Core has no list, and nothing asks it for the servers',async () => {
  const {client,asked} = start(() => ({status:404,body:{error:''}}));
  await client.look();
  assert.equal(client.state(),'old');
  assert.ok(!asked.includes('POST /mcp/check'));
});
