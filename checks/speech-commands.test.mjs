// `circus voice say`, `speech` and `speak`, with stand-ins of Circus Core, of its window and of a server that speaks.
import assert from 'node:assert/strict';
import {existsSync,mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {after,beforeEach,test} from 'node:test';

const home = mkdtempSync(join(tmpdir(),'circus-speech-'));
Object.assign(process.env,{HOME:home,XDG_DATA_HOME:join(home,'data')});
const {default:startVoice} = await import('../src/built-in/voice/core.ts');
const {default:hasSameWords} = await import('../src/built-in/voice/core-same-words.ts');

const commands = new Map(),keys = new Map(),asked = [];
let entries = [],chat,answer = () => {},status = 200;
startVoice({
  addCommand:(usage,{run}) => commands.set(usage.split(' ')[1],run),
  ownChat:async () => chat,
  keys:{get:async name => keys.get(name),set:async (name,key) => key ? keys.set(name,key) : keys.delete(name)},
  async host(method,path,body) {
    if (method === 'GET') return entries.filter(({type}) => new URLSearchParams(path.split('?')[1]).get('type') === type);
    entries.push(body);
    answer(body.data);
  }
});
const run = async (name,args = {}) => (await commands.get(name)(args,{folder:home})).json;
const server = createServer(async (request,response) => {
  let body = '';
  for await (const part of request) body += part;
  if (request.method === 'POST') {
    asked.push(JSON.parse(body));
    response.statusCode = status;
  }
  response.end(request.method === 'POST' && status === 200 ? 'sound' : '{}');
}).listen(0,'127.0.0.1');
await new Promise(resolve => server.on('listening',resolve));
const connect = () => run('connect',{service:'server',address:`http://127.0.0.1:${server.address().port}/v1`,'speech-model':'tts','voices':'nova, onyx'});

beforeEach(() => {
  rmSync(join(home,'.circus'),{recursive:true,force:true});
  entries = [];
  asked.length = 0;
  chat = {agent:'pi',session:'one'};
  answer = () => {};
  status = 200;
});
after(() => {
  server.close();
  rmSync(home,{recursive:true});
});

test('agents of a new user only write',async () => {
  const {isOn,models,here} = await run('speech');
  assert.deepEqual([isOn,models],[false,[]]);
  assert.ok(here.length && here.every(({isReady}) => !isReady));
  await assert.rejects(run('speech',{on:true}),{kind:'not_ready'});
  await assert.rejects(run('speak',{text:'Hello'}),{kind:'not_found'});
});

test('a judge tells whether a thought is complete, and only after the user chose it',async t => {
  const real = globalThis.fetch,told = [];
  let noul = .9,status = 200;
  t.mock.method(globalThis,'fetch',async (url,options) => {
    if (!String(url).includes('typesafe.ai')) return real(url,options);
    told.push([options.headers.authorization,JSON.parse(options.body).state.transcript]);
    return Response.json({answers:{finished:{noul}}},{status});
  });
  await assert.rejects(run('finished',{text:'Look at'}),{kind:'not_ready'});
  assert.deepEqual([(await run('turns')).judge,(await run('turns')).chime],['agent',true]);
  await assert.rejects(run('turns',{judge:'typesafe'}),{kind:'usage'});
  status = 401;
  await assert.rejects(run('turns',{judge:'typesafe',key:'wrong'}),{kind:'service_failed'});
  await assert.rejects(run('finished',{text:'Look at'}),{kind:'not_ready'});
  status = 200;
  await run('turns',{judge:'typesafe',key:'secret'});
  assert.equal((await run('finished',{text:'Look at the tests'})).isFinished,true);
  noul = .1;
  assert.equal((await run('finished',{text:'Look at'})).isFinished,false);
  assert.deepEqual(told.at(-1),['Bearer secret','Look at']);
  // The agent of the chat needs no key, and the way back does not ask for it again.
  await run('turns',{judge:'agent'});
  await assert.rejects(run('finished',{text:'Look at'}),{kind:'not_ready'});
  await run('turns',{judge:'typesafe'});
  assert.equal((await run('finished',{text:'Look at'})).isFinished,false);
  const {judge,chime,judges} = await run('turns',{judge:'nobody',chime:'off'});
  assert.deepEqual([judge,chime,judges.map(({isReady}) => isReady)],['nobody',false,[true,false]]);
  await assert.rejects(run('finished',{text:'Look at'}),{kind:'not_ready'});
});

test('the user chooses the model, the voice, the speed and the chats',async () => {
  await connect();
  assert.equal((await run('speech')).isOn,false);
  await run('speech',{on:true});
  const {isOn,model,voice,speed} = await run('speech',{voice:'onyx',speed:'1.75'});
  assert.deepEqual({isOn,model,voice,speed},{isOn:true,model:'tts',voice:'onyx',speed:1.75});
  await assert.rejects(run('speech',{voice:'marin'}),{kind:'not_found'});
  await assert.rejects(run('speech',{speed:'fast'}),{kind:'usage'});
  await run('forget',{source:'server'});
  assert.equal((await run('speech')).isOn,false);
});

test('a service from before is offered, and it speaks only after the user turns speech on',async () => {
  await connect();
  const {isOn,model,voice} = await run('speech');
  assert.deepEqual([isOn,model,voice],[false,'tts','nova']);
  // The chosen model is gone. A change of something else must not let the paid one speak in its place.
  mkdirSync(join(home,'data','circus','voice','supertonic-3'),{recursive:true});
  await run('speech',{on:true,model:'supertonic-3'});
  await run('forget',{source:'supertonic-3'});
  const after = await run('speech',{speed:'1.5'});
  assert.deepEqual([after.isOn,after.model],[false,'tts']);
  assert.equal((await run('speech',{on:true})).isOn,true);
});

test('a mistake in the file of the settings is told',async () => {
  mkdirSync(join(home,'.circus'));
  for (const speech of [{speed:'fast'},{speed:9}]) {
    writeFileSync(join(home,'.circus','voice.json'),JSON.stringify({speech}));
    await assert.rejects(run('speech'),{kind:'bad_settings'});
  }
});

test('a model of this computer speaks without a service, and its end ends the speech',async () => {
  mkdirSync(join(home,'data','circus','voice','supertonic-3'),{recursive:true});
  const {isOn,model,voice} = await run('speech',{on:true});
  assert.deepEqual([isOn,model,voice],[true,'supertonic-3','M1']);
  await assert.rejects(run('speak',{text:'Hello'}),{kind:'model_failed'});
  await run('forget',{source:'supertonic-3'});
  assert.equal((await run('speech')).isOn,false);
});

test('a longer reading uses the parts of the one before',async () => {
  await connect();
  await run('speech',{on:true,voice:'onyx'});
  for (const id of ['read-a','read-b','m1']) await run('speak',{text:'The tests passed.',id});
  await run('speak',{text:'Both.',id:'read-ab',parts:'read-a,read-b','keep-parts':true});
  assert.deepEqual((await run('kept')).ids.sort(),['read-a','read-ab','read-b']);
  await run('speak',{text:'Both.',id:'read-ba',parts:'read-b,read-a'});
  assert.deepEqual((await run('kept')).ids.sort(),['read-ab','read-ba']);
});

test('a sound with a name costs only once',async () => {
  await connect();
  await run('speech',{on:true,voice:'onyx'});
  await assert.rejects(run('speak',{text:'The tests passed.',id:'m1',kept:true}),{kind:'not_found'});
  assert.deepEqual(asked,[]);
  const first = await run('speak',{text:'The tests passed.',id:'m1'});
  assert.deepEqual(await run('speak',{text:'The tests passed.',id:'m1'}),first);
  assert.deepEqual(await run('speak',{text:'The tests passed.',id:'m1',kept:true}),first);
  assert.equal(Buffer.from(first.data,'base64').toString(),'sound');
  assert.deepEqual(asked,[{model:'tts',input:'The tests passed.',voice:'onyx',response_format:'mp3'}]);
  await assert.rejects(run('speak',{text:'Hello',id:'../m2'}),{kind:'usage'});
});

test('a failure of the service leaves no sound',async () => {
  await connect();
  status = 402;
  await assert.rejects(run('speak',{text:'Hello',id:'m3'}),/no credit left/);
  assert.ok(!existsSync(join(home,'.circus','speech')));
});

test('the agent learns what became of its message',async () => {
  for (const state of [{state:'speaking'},{state:'waits'},{state:'off'},{state:'idle'},{state:'early'},{state:'failed',reason:'No credit.'}]) {
    answer = ({id}) => entries.push({type:'speech-state',data:{id:'another',state:'waits'}},{type:'speech-state',data:{id,...state}});
    const told = await run('say',{text:' Done. '});
    assert.equal(told.state,state.state);
    assert.ok(told.text.includes(state.reason ?? ''));
    assert.equal(entries.findLast(({type}) => type === 'speech').data.text,'Done.');
  }
});

test('without a window the message is in the chat, and nobody heard it',async () => {
  assert.equal((await run('say',{text:'Done.'})).state,null);
  assert.equal(entries.length,1);
});

test('only a short message of a chat is said',async () => {
  await assert.rejects(run('say',{text:' '}),{kind:'usage'});
  await assert.rejects(run('say',{text:'a'.repeat(1001)}),{kind:'usage'});
  chat = null;
  await assert.rejects(run('say',{text:'Done.'}),{kind:'not_found'});
  assert.deepEqual(entries,[]);
});

test('numbers and foreign words may sound in another way, and other words are told',() => {
  assert.ok(hasSameWords('Упал 1 тест из 24, всё ок.','Упал один тест из двадцати четырех все ок'));
  assert.ok(hasSameWords('Pull request 24 влит','Пул реквест двадцать четыре влит'));
  assert.ok(hasSameWords('Ten tests, 95% passed','10 tests, ninety-five percent passed'));
  assert.ok(!hasSameWords('Готово. Тесты прошли.','Конечно! Готово. Тесты прошли.'));
  assert.ok(!hasSameWords('The deploy failed','The deploy worked'));
  assert.ok(!hasSameWords('Готово, жду ответа','Готово'));
});

test('the sounds of sentences become the sound of their message without a second payment',async () => {
  await connect();
  const first = await run('speak',{text:'I look.',id:'a'}),second = await run('speak',{text:'It works.',id:'b'});
  const whole = await run('speak',{text:'I look. It works.',id:'m1',parts:'a,b'});
  const sound = ({data}) => Buffer.from(data,'base64');
  assert.deepEqual(sound(whole),Buffer.concat([sound(first),sound(second)]));
  assert.equal(asked.length,2);
  assert.deepEqual(await run('speak',{text:'I look. It works.',id:'m1',kept:true}),whole);
  // Without one of them the whole text gets a new sound.
  await run('speak',{text:'I look. It works.',id:'m2',parts:'a,b'});
  assert.equal(asked.length,3);
});

test('sounds with a head join to one',async () => {
  const {joinSounds} = await import('../src/built-in/voice/core-joined.ts'),{toWav} = await import('../src/built-in/voice/core-wav.ts');
  const wave = byte => ({type:'wav',bytes:toWav(Buffer.alloc(200,byte),24000)});
  assert.deepEqual(joinSounds([wave(1),wave(2)]).bytes,toWav(Buffer.concat([Buffer.alloc(200,1),Buffer.alloc(200,2)]),24000));
  assert.equal(joinSounds([wave(1),{type:'wav',bytes:toWav(Buffer.alloc(200),16000)}]),undefined);
  const tag = Buffer.from([...Buffer.from('ID3'),4,0,0,0,0,0,3,9,9,9]),frame = Buffer.from([0xff,0xfb,0x92,0xc4,1,2,3,4]);
  const mp3 = {type:'mp3',bytes:Buffer.concat([tag,frame])};
  assert.deepEqual(joinSounds([mp3,mp3]).bytes,Buffer.concat([frame,frame]));
});
