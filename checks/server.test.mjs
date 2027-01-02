// Who can use the server of Circus: every program and site of this computer reaches its port.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { request } from 'node:http';
import { after, test } from 'node:test';
import { createSite } from '../src/server/site.mjs';

const KEY = 'the-key',taken = [],opened = [];
const agents = {
  open(send) { send({op:'machines',machines:[]}); return () => {}; },
  receive:message => { taken.push(message); },
  readExtension:async address => address.includes('mine') ? 'run()' : undefined
};
const site = createSite({key:KEY,agents,openOutside:async address => { opened.push(address); }}).listen(0,'127.0.0.1');
await once(site,'listening');
const {port} = site.address(),own = `http://localhost:${port}`;
after(() => { site.closeAllConnections(); site.close(); });

const withKey = {authorization:'Bearer ' + KEY},json = {'content-type':'application/json'},message = {op:'connect'};
/** fetch() sets the host and the origin itself, so this is a plain request. */
function ask(method, path, headers = {}, body) {
  return new Promise((resolve, reject) => {
    const asked = request({port,host:'127.0.0.1',method,path,headers:{host:`localhost:${port}`,...headers}},async answer => {
      if (path === '/live/lines' && answer.statusCode === 200) { answer.destroy(); return resolve({status:200}); }
      let text = '';
      for await (const part of answer) text += part;
      resolve({status:answer.statusCode,text,headers:answer.headers});
    });
    asked.on('error',reject).end(body && JSON.stringify(body));
  });
}
const statusOf = async (...words) => (await ask(...words)).status;

test('The key opens the lines, and the page can send messages',async () => {
  assert.equal(await statusOf('GET','/live/lines',withKey),200);
  assert.equal(await statusOf('POST','/live/messages',{...withKey,...json,origin:own},message),202);
  assert.deepEqual(taken.splice(0),[message]);
});
test('Without the key nothing starts',async () => {
  for (const authorization of [undefined,'','Bearer','Bearer another',KEY]) {
    const headers = {...json,origin:own,...authorization !== undefined && {authorization}};
    assert.equal(await statusOf('GET','/live/lines',headers),401);
    assert.equal(await statusOf('POST','/live/messages',headers,message),401);
    assert.equal(await statusOf('POST','/live/outside',headers,{url:'https://example.com/'}),401);
    assert.equal(await statusOf('POST','/tickets',headers),401);
  }
  assert.deepEqual([taken,opened],[[],[]]);
});
test('Another site starts nothing, also with the key',async () => {
  for (const origin of [undefined,'null','http://localhost:1','https://example.com']) {
    const headers = {...withKey,...json,...origin && {origin}};
    assert.equal(await statusOf('POST','/live/messages',headers,message),403);
    assert.equal(await statusOf('POST','/live/outside',headers,{url:'https://example.com/'}),403);
  }
  assert.deepEqual([taken,opened],[[],[]]);
});
test('A name of another site that leads to this computer gets nothing',async () => {
  for (const host of [`example.com:${port}`,'localhost',`localhost:${port}.example.com`]) {
    for (const path of ['/','/key','/live/lines']) assert.equal(await statusOf('GET',path,{...withKey,host}),403);
  }
});
test('A ticket gives the key once, and only to the page of the server',async () => {
  const {ticket} = JSON.parse((await ask('POST','/tickets',withKey)).text);
  assert.equal(await statusOf('POST','/ticket',{...json,origin:'https://example.com'},{ticket}),403);
  assert.equal(await statusOf('POST','/ticket',{...json,origin:own},{ticket:'another'}),401);
  assert.equal(await statusOf('POST','/ticket',{...json,origin:own},{ticket:'x'.repeat(2000)}),401);
  assert.deepEqual(JSON.parse((await ask('POST','/ticket',{...json,origin:own},{ticket})).text),{key:KEY});
  assert.equal(await statusOf('POST','/ticket',{...json,origin:own},{ticket}),401);
});
test('Only web and mail addresses open in the browser of the system',async () => {
  const headers = {...withKey,...json,origin:own};
  for (const url of ['file:///etc/passwd','javascript:alert(1)','calc.exe',undefined]) assert.equal(await statusOf('POST','/live/outside',headers,{url}),400);
  assert.equal(await statusOf('POST','/live/outside',headers,{url:'https://example.com/a'}),204);
  assert.deepEqual(opened.splice(0),['https://example.com/a']);
});
test('The script of an extension comes only to the page',async () => {
  assert.equal(await statusOf('GET','/extensions/mine/window.js',{'sec-fetch-site':'same-origin'}),200);
  for (const from of ['cross-site','same-site',undefined]) assert.equal(await statusOf('GET','/extensions/mine/window.js',from && {'sec-fetch-site':from}),401);
});
test('The page cannot stand in a frame of another site',async () => {
  assert.equal((await ask('GET','/key')).headers['content-security-policy'],"frame-ancestors 'none'");
});
