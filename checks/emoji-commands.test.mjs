// The commands of the extension "Emoji and GIFs" for circus, with a stand-in of Circus Core and of KLIPY.
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {homedir,tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import startEmoji from '../src/built-in/emoji/core.ts';

const CHAT = {agent:'pi',session:'one'};
const user = (messageId,text,more) => ({sessionUpdate:'user_message',messageId,content:[{type:'text',text}],_meta:{'app.circus/time':'2026-12-28T10:00:00Z',...more}});
const PARTS = {
  last:{before:'older',updates:[user('u2','Ship it'),{sessionUpdate:'agent_message',messageId:'a1',content:[{type:'text',text:'Done'}]},
    user('x1','<circus from="t7 reviewer">Looks good</circus>'),user('x2','Approved',{'app.circus/fromExtension':'plan'})]},
  older:{before:null,updates:[user('u1','Hello\nthere')]}
};

/** Returns {run(name, args), entries, keys}. */
function start({chat = CHAT,key} = {}) {
  const commands = new Map(),entries = [],keys = new Map(key ? [['klipy',key]] : []);
  startEmoji({
    addCommand:(usage,command) => commands.set(usage.replace(/ [<[].*/,''),command),
    ownChat:async () => chat,
    keys:{get:async name => keys.get(name),set:async (name,value) => value ? keys.set(name,value) : keys.delete(name)},
    async host(method,path,body) {
      if (path === '/agents/pi/history') return PARTS[body.before ?? 'last'];
      if (method === 'POST' && path === '/entries') return entries.push(body);
      assert.equal(path,'/entries?agent=pi&session=one&type=emoji-reaction');
      return entries.map(({data}) => ({data}));
    }
  });
  return {entries,keys,run:(name,args = {}) => commands.get(name).run(args,{folder:'/',caller:'test'})};
}

test('an agent finds the messages of the user and reacts to one',async () => {
  const {run,entries} = start();
  const list = async () => (await run('emoji messages')).json.messages.map(({id,text,reaction}) => [id,text,reaction]);
  assert.deepEqual(await list(),[['u2','Ship it',undefined],['u1','Hello there',undefined]]);
  await run('emoji react',{emoji:'🎉'});
  await run('emoji react',{emoji:'❤',to:'u1'});
  assert.deepEqual(entries[0],{...CHAT,type:'emoji-reaction',data:{message:'u2',from:'agent',emoji:'🎉'}});
  assert.deepEqual(await list(),[['u2','Ship it','🎉'],['u1','Hello there','❤️']]);
  await run('emoji react',{emoji:'👍'});
  await run('emoji remove',{to:'u1'});
  assert.deepEqual(await list(),[['u2','Ship it','👍'],['u1','Hello there',undefined]]);
});

test('a wrong emoji, a wrong message and a person at a shell get a reason',async () => {
  const {run,entries} = start();
  for (const emoji of ['ok','👍👍','']) await assert.rejects(run('emoji react',{emoji}),{kind:'invalid_params'});
  await assert.rejects(run('emoji react',{emoji:'👍',to:'x1'}),{kind:'not_found'});
  await assert.rejects(start({chat:null}).run('emoji react',{emoji:'👍'}),{kind:'not_found'});
  assert.deepEqual(entries,[]);
});

/** Plays KLIPY for one test. Returns the addresses that were asked. Only a search puts its mark at the end of an ID. */
function playKlipy(context) {
  const asked = [],size = {gif:{url:'https://static.klipy.com/a.gif',width:20,height:10,size:3}};
  const gif = {slug:'happy-1',title:'Happy "[dance]"\n& <more>',file:{md:{gif:{...size.gif,url:'https://static.klipy.com/large.gif',size:9e6}},sm:size}};
  context.mock.method(globalThis,'fetch',async address => {
    const url = new URL(address);
    asked.push(url.pathname + url.search);
    if (url.host === 'static.klipy.com') return new Response('GIF');
    if (!url.pathname.startsWith('/api/v1/good/')) return Response.json({result:false,errors:{message:['The provided API key is invalid']}},{status:404});
    const slugs = url.searchParams.get('slugs'),found = slugs ? [gif] : [{...gif,slug:'happy-1--kQd'}];
    return Response.json({result:true,data:{data:slugs === 'none' ? [] : found,has_next:true}});
  });
  return asked;
}

test('a search and a download of a GIF',async context => {
  const asked = playKlipy(context),{run} = start({key:'good'});
  assert.deepEqual((await run('gifs search',{words:['happy','dance']})).json,{items:[{id:'happy-1--kQd',title:'Happy "[dance]"\n& <more>'}],hasMore:true});
  assert.equal(asked[0],'/api/v1/good/gifs/search?page=1&per_page=24&q=happy+dance');
  assert.equal((await run('gifs search',{full:true,page:'2'})).json.items[0].url,'https://static.klipy.com/a.gif','a GIF of more than 2 MB');
  assert.equal(asked[1],'/api/v1/good/gifs/trending?page=2&per_page=24');
  await assert.rejects(run('gifs save',{id:'none'}),{kind:'not_found'});

  const home = process.env.HOME,own = await mkdtemp(join(tmpdir(),'emoji-'));
  context.after(async () => {
    process.env.HOME = home;
    await rm(own,{recursive:true});
  });
  process.env.HOME = own;
  assert.equal(homedir(),own);
  const {text,json} = await run('gifs save',{id:'happy-1--kQd'});
  assert.equal(text,`<img src="${own}/.circus/gifs/happy-1.gif" alt="Happy &quot;[dance]&quot; &amp; &lt;more&gt;" frame="none">`);
  assert.equal(await readFile(json.path,'utf8'),'GIF');
});

test('the key is tried, moves from the window once and can go',async context => {
  playKlipy(context);
  const {run,keys} = start();
  await assert.rejects(run('gifs search'),error => error.kind === 'no_key' && /Settings → GIFs/.test(error.hint));
  assert.deepEqual((await run('gifs search',{full:true})).json,{needsKey:true,problem:''});
  await assert.rejects(run('gifs key',{set:'bad'}),{kind:'bad_key'});
  assert.equal(keys.size,0);
  assert.deepEqual((await run('gifs key',{move:'old'})).json,{hasKey:true});
  assert.deepEqual((await run('gifs search',{full:true})).json,{needsKey:true,problem:'KLIPY does not know this key.'});
  await run('gifs key',{set:'good'});
  await run('gifs key',{move:'old'});
  assert.equal(keys.get('klipy'),'good');
  assert.deepEqual((await run('gifs key',{forget:true})).json,{hasKey:false});
});
