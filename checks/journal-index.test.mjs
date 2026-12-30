// Each connection tells the whole conversation again. The window gets only the last one.
// Run: node --test checks/journal-index.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JournalIndex } from '../src/real/index.mjs';

const request = id => ({agent:'pi',direction:'to_agent',
  message:{id,method:'session/resume',params:{sessionId:'s1',replayFrom:{type:'start'}}}});
const answer = (id, end = {result:{}}) => ({agent:'pi',direction:'from_agent',message:{id,...end}});
const says = (text, sessionId = 's1') => ({agent:'pi',direction:'from_agent',
  message:{method:'session/update',params:{sessionId,update:{sessionUpdate:'agent_message',text}}}});

function readAll(lines) {
  const index = new JournalIndex();
  for (const line of lines) index.take(line);
  return index;
}

test('keeps only the last whole conversation of a session', () => {
  const last = [request('b'),says('new'),answer('b'),says('later')];
  const other = says('other','s2');
  const index = readAll([request('a'),says('old'),answer('a'),other,...last]);
  assert.deepEqual(index.history('pi','s1'),last);
  assert.deepEqual(index.history('pi','s2'),[other]);
});

test('knows the commands that the last session of an agent told',() => {
  const [fix,look] = ['skill:fix','skill:look'].map(name => ({type:'command',name}));
  const update = commands => ({agent:'pi',direction:'from_agent',
    message:{method:'session/update',params:{sessionId:'s1',update:{sessionUpdate:'available_commands_update',availableCommands:commands}}}});
  const index = readAll([answer('a',{result:{sessionId:'s1',availableCommands:[fix]}})]);
  const before = index.facts('pi');
  assert.deepEqual(before.commands,[fix]);
  // The same ones again and an agent that still loads are no news.
  for (const commands of [[fix],[]]) index.take(update(commands));
  assert.equal(index.facts('pi'),before);
  index.take(update([fix,look]));
  assert.deepEqual(index.facts('pi').commands,[fix,look]);
});

test('knows only the logins that work with a request',() => {
  // An older agent host tells the command of Claude Code. A newer one runs it, and tells an ordinary login.
  const methods = type => readAll([answer('a',{result:{authMethods:[{methodId:'claude-ai-login',type}]}})]).facts('pi').login.methods;
  assert.deepEqual(methods('terminal'),[]);
  assert.deepEqual(methods('agent'),['claude-ai-login']);
});

test('a note of a newer host that it does not know is no news',() => {
  const index = new JournalIndex(),before = index.facts('');
  const lines = index.take({seq:1,agent:'',direction:'host',message:{method:'_circus/list_changed',params:{rev:5}}},100);
  assert.deepEqual(lines,[]);
  assert.equal(index.facts(''),before,'the page would get everything again');
});

test('keeps the older lines until the agent told all, and after a failure', () => {
  const lines = [request('a'),says('old'),answer('a'),request('b'),says('half')];
  assert.deepEqual(readAll(lines).history('pi','s1'),lines);
  const failed = [...lines,answer('b',{error:{message:'No'}})];
  assert.deepEqual(readAll(failed).history('pi','s1'),failed);
});

test('knows whether the sessions of an agent hear recordings',() => {
  const AUDIO = 'app.circus/audio',index = new JournalIndex();
  assert.equal(index.facts('pi').audio,false);
  index.take(answer('i',{result:{capabilities:{session:{prompt:{audio:{}}}}}}));
  assert.equal(index.facts('pi').audio,true);
  index.take(answer('n',{result:{sessionId:'s1',_meta:{[AUDIO]:false}}}));
  const before = index.facts('pi');
  assert.equal(before.audio,false);
  const update = audio => ({agent:'pi',direction:'from_agent',
    message:{method:'session/update',params:{sessionId:'s1',update:{sessionUpdate:'session_info_update',_meta:{[AUDIO]:audio}}}}});
  index.take(update(false));
  assert.equal(index.facts('pi'),before,'the same is no news');
  index.take(update(true));
  assert.equal(index.facts('pi').audio,true);
});

const prompt = id => ({agent:'pi',direction:'to_agent',message:{id,method:'session/prompt',params:{sessionId:'s1'}}});
const asks = id => ({agent:'pi',direction:'from_agent',message:{id,method:'elicitation/create',params:{sessionId:'s1'}}});
const uses = used => ({agent:'pi',direction:'from_agent',message:{method:'session/update',params:{sessionId:'s1',update:{sessionUpdate:'usage_update',used}}}});
const ends = {agent:'pi',direction:'host',text:'Exited: 0 (session s1)'};
const time = '2026-12-28T12:00:00Z';

test('a replay leaves the messages that still wait for the agent',() => {
  const waits = prompt('w'),replay = [{...request('b'),time},says('new'),answer('b')];
  const index = readAll([prompt('p'),answer('p'),waits,asks('q'),...replay]);
  assert.deepEqual([index.history('pi','s1'),index.since('pi','s1')],[[waits,...replay],time]);
  index.take(answer('w'));
  index.take(request('c'));
  index.take(answer('c'));
  assert.deepEqual(index.history('pi','s1'),[request('c'),answer('c')]);
  assert.deepEqual(readAll([waits,ends,...replay]).history('pi','s1'),replay);
});

test('the largest session loses its oldest lines at the limit, but not what still counts',() => {
  const index = new JournalIndex({limit:100}),quiet = says('quiet','s2'),waits = prompt('w'),question = asks('q');
  index.take(quiet,30);
  const cancel = {agent:'pi',direction:'from_agent',message:{method:'$/cancel_request',params:{requestId:'c'}}};
  for (const line of [request('r'),uses(1),prompt('p'),answer('p'),waits,question,asks('c'),cancel,uses(2)]) index.take(line,1);
  const last = {...says('last'),time};
  for (const line of [says('old'),says('old'),last]) index.take(line,25);
  assert.deepEqual(index.history('pi','s1'),[waits,question,uses(2),last]);
  assert.deepEqual([index.since('pi','s1'),index.history('pi','s2')],[time,[quiet]]);
  // The work goes on, and the lines stay below the limit.
  for (let count = 0; count < 1000; count++) index.take(says('more'),10);
  const lines = index.history('pi','s1');
  assert.deepEqual(lines.slice(0,3),[waits,question,uses(2)]);
  assert.ok(lines.length < 11,`${lines.length} lines`);
});

test('the end of a question goes to the session that asked, and so does the answer after it',() => {
  const index = new JournalIndex(),line = (method, params) => ({agent:'pi',direction:'from_agent',message:{method,params}});
  const link = {...asks('l'),message:{id:'l',method:'elicitation/create',params:{sessionId:'s2',mode:'url',elicitationId:'e1'}}};
  const ends = [line('$/cancel_request',{requestId:'q'}),line('elicitation/complete',{elicitationId:'e1'})];
  for (const question of [asks('q'),link]) index.take(question);
  assert.deepEqual(ends.map(end => index.take(end)),[[{session:'s1',line:ends[0]}],[{session:'s2',line:ends[1]}]]);
  const answers = ['q','l'].map(id => ({agent:'pi',direction:'to_agent',message:{id,result:{action:'cancel'}}}));
  assert.deepEqual(answers.map(answer => index.take(answer)[0].session),['s1','s2']);
  assert.deepEqual(ends.map(end => index.take(end)),[[],[]],'nobody asks any more');
  // The user takes a message back. Its request belongs to the page.
  assert.deepEqual(index.take({...line('$/cancel_request',{requestId:'q'}),direction:'to_agent'}),[]);
});

test('the end of a session counts until the session works again',() => {
  const readSmall = lines => {
    const index = new JournalIndex({limit:7});
    for (const line of [...lines,says('last')]) index.take(line,line.message?.params?.update?.text === 'last' ? 4 : 1);
    return index.history('pi','s1');
  };
  assert.deepEqual(readSmall([asks('q'),says('a'),says('b'),ends]),[ends,says('last')]);
  assert.deepEqual(readSmall([says('a'),ends,says('b'),says('c')]),[says('last')]);
  const close = {agent:'pi',direction:'to_agent',message:{id:'x',method:'session/close',params:{sessionId:'s1'}}};
  assert.deepEqual(readSmall([says('a'),close,ends,answer('x')]),[ends,says('last')]);
});

test('knows from where on the journal has all lines',() => {
  const index = new JournalIndex();
  index.first = 5;
  index.take({...prompt('w'),seq:2,time:'2026-12-28T11:00:00Z'});
  assert.equal(index.since('pi','s1'),undefined);
  index.take({...says('new'),seq:5,time});
  assert.equal(index.since('pi','s1'),time);
});
