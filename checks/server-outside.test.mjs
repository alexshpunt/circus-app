// Other devices of the user at the server: off at first, a key for each device, and nothing that decides about the server.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { request } from 'node:http';
import { test } from 'node:test';
import { createSite } from '../src/server/site.mjs';

const KEY = 'the-key',ADDRESS = 'https://computer.example.net',OUTSIDE = {host:'computer.example.net',origin:ADDRESS},message = {op:'connect'};

/** Returns {taken, kept(), here(method, path, headers, body), there(…)}. there() asks as a device at the address of the network. */
async function startSite(t, outside) {
  const taken = [];
  let kept = outside,stopped = 0;
  const agents = {open(send) { send({op:'machines',machines:[]}); return () => {}; },receive:each => { taken.push(each); },readExtension:async () => {}};
  let page = '<script></script>';
  const site = createSite({key:KEY,readPage:async () => page,outside,keepOutside:next => { kept = next; },agents,openOutside:async () => {},stop:() => stopped++}).listen(0,'127.0.0.1');
  await once(site,'listening');
  t.after(() => { site.closeAllConnections(); site.close(); });
  const {port} = site.address();
  function ask(method, path, headers, body) {
    return new Promise((resolve, reject) => {
      request({port,host:'127.0.0.1',method,path,headers:{'content-type':'application/json',...headers}},async answer => {
        if (path === '/live/lines' && answer.statusCode === 200) return resolve({status:200,answer});
        let text = '';
        for await (const part of answer) text += part;
        resolve({status:answer.statusCode,text,headers:answer.headers});
      }).on('error',reject).end(body && JSON.stringify(body));
    });
  }
  const own = {host:`localhost:${port}`,origin:`http://localhost:${port}`,authorization:'Bearer ' + KEY};
  return {
    change(next) { page = next; },
    taken,kept:() => kept,stopped:() => stopped,
    here:(method, path, body, headers) => ask(method,path,{...own,...headers},body),
    there:(method, path, body, key, headers) => ask(method,path,{...OUTSIDE,...key && {authorization:'Bearer ' + key},...headers},body),
    async code() { return JSON.parse((await this.here('POST','/outside',{address:ADDRESS})).text).code; },
    async pair() { return JSON.parse((await this.there('POST','/ticket',{ticket:await this.code()})).text).key; }
  };
}

test('The address of the network answers only after the user turned it on',async t => {
  const site = await startSite(t);
  for (const path of ['/','/key','/live/lines']) assert.equal((await site.there('GET',path,undefined,KEY)).status,403);
  await site.code();
  assert.equal((await site.there('GET','/')).status,200);
});
test('A device gets a key of its own for a code, once, and it works after a restart',async t => {
  const site = await startSite(t),code = await site.code();
  assert.match(code,/^[A-Z2-9]{8}$/);
  assert.equal((await site.here('POST','/ticket',{ticket:code})).status,401,'The code is only for other devices');
  const {key} = JSON.parse((await site.there('POST','/ticket',{ticket:code},undefined,{'user-agent':'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)'})).text);
  assert.equal((await site.there('POST','/ticket',{ticket:code})).status,401);
  assert.equal((await site.there('GET','/live/lines',undefined,key)).status,200);
  assert.equal((await site.there('POST','/live/messages',message,key)).status,202);
  assert.deepEqual(site.taken,[message]);
  assert.deepEqual(site.kept().devices.map(({name}) => name),['iPhone']);
  assert.ok(!JSON.stringify(site.kept()).includes(key),'The server keeps only the hash');
  const next = await startSite(t,site.kept());
  assert.equal((await next.there('GET','/live/lines',undefined,key)).status,200);
});
test('Without its key a device starts nothing, and the two kinds of keys do not work in the place of the other',async t => {
  const site = await startSite(t),key = await site.pair(),{ticket} = JSON.parse((await site.here('POST','/tickets')).text);
  for (const wrong of [undefined,'another',KEY]) {
    assert.equal((await site.there('GET','/live/lines',undefined,wrong)).status,401);
    assert.equal((await site.there('POST','/live/messages',message,wrong)).status,401);
  }
  assert.equal((await site.there('POST','/ticket',{ticket})).status,401,'A ticket of this computer');
  assert.equal((await site.here('GET','/live/lines',undefined,{authorization:'Bearer ' + key})).status,401);
  assert.equal((await site.there('POST','/live/messages',message,key,{origin:'https://example.com'})).status,403);
  assert.deepEqual(site.taken,[]);
});
test('A device cannot stop the server, let others in or open something on the computer',async t => {
  const site = await startSite(t),key = await site.pair();
  for (const path of ['/stop','/tickets','/outside','/live/outside']) assert.equal((await site.there('POST',path,{address:ADDRESS,url:'https://example.com/'},key)).status,404,path);
  assert.equal(site.stopped(),0);
});
test('Ten wrong codes end the open one',async t => {
  const site = await startSite(t),code = await site.code();
  for (let i = 0;i < 10;i++) assert.equal((await site.there('POST','/ticket',{ticket:'WRONG' + i})).status,401);
  assert.equal((await site.there('POST','/ticket',{ticket:code})).status,401);
});
test('After the user turned it off, all devices lose the access at once',async t => {
  const site = await startSite(t),key = await site.pair(),{answer} = await site.there('GET','/live/lines',undefined,key),ended = new Promise(resolve => answer.on('close',resolve));
  answer.on('error',() => {}).resume();
  assert.equal((await site.here('POST','/outside',{})).status,204);
  await ended;
  assert.equal(site.kept(),undefined);
  assert.equal((await site.there('GET','/')).status,403);
  await site.code();
  assert.equal((await site.there('GET','/live/lines',undefined,key)).status,401);
});
test('The page goes to a device again only after a change',async t => {
  const site = await startSite(t);
  await site.code();
  const load = tag => site.there('GET','/',undefined,undefined,tag && {'if-none-match':tag}),{etag} = (await load()).headers;
  assert.equal((await load(etag)).status,304);
  site.change('<script>1</script>');
  const next = await load(etag);
  assert.equal(next.status,200);
  assert.notEqual(next.headers.etag,etag);
});
test('The installed page starts with the key of its device, and with no other text',async t => {
  const site = await startSite(t),key = await site.pair(),startOf = async told => JSON.parse((await site.there('GET','/manifest.webmanifest?key=' + told)).text).start_url;
  assert.equal(await startOf(key),'/#key=' + key);
  assert.equal(await startOf('another'),'/');
  assert.equal(await startOf(KEY),'/');
});
