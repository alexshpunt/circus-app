// The limits of an agent and the work that waits for one. Run: node --test checks/limits.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load-modules.mjs';

const {readMeters,resetOf,timeText} = load('limits/meters');
const createLimits = load('limits/source');
const createConversation = load('real/conversation');
const {agentOf,shown,word,doing,fact} = load('agents/state');

const NOW = new Date(2026,0,7,15,0).getTime(); // a Wednesday
const at = (day, hour, minute = 0) => new Date(2026,0,day,hour,minute).getTime();
const iso = ms => new Date(ms).toISOString();
const plan = (percent, resetsAt = at(7,18,40)) => ({poolId:'plan',label:'Plan usage',meters:[
  {meterId:'five_hour',label:'5-hour limit',window:'PT5H',usedPercent:percent,resetsAt:iso(resetsAt)},
  {meterId:'seven_day',label:'Weekly limit',window:'P7D',usedPercent:61,resetsAt:iso(at(12,9))}
]});

test('each limit has a name, its used part and its reset',() => {
  const model = {poolId:'seven_day_large',label:'Large weekly',meters:[{meterId:'seven_day',label:'Weekly limit',window:'P7D',usedPercent:80}]};
  const paid = {poolId:'spend',meters:[{meterId:'cap',label:'Spend cap',used:30,limit:20}]};
  const rest = {poolId:'credits',meters:[{meterId:'balance',remaining:5}]};
  const read = readMeters([plan(34),model,paid,rest,{poolId:'extra',state:'unavailable'}],NOW);
  assert.deepEqual(read.map(({name,short,percent,isNear,isFull}) => [name,short,percent,isNear,isFull]),[
    ['5 hours','5 h',34,false,false],['Week','week',61,false,false],['Large weekly','Large weekly',80,true,false],['Spend cap','Spend cap',150,false,true]]);
  assert.equal(read[0].resetsAt,at(7,18,40));
});

test('a limit starts again from nothing after its reset',() => {
  const [hours] = readMeters([plan(100)],at(7,18,41));
  assert.deepEqual([hours.percent,hours.isFull,hours.resetsAt],[0,false,undefined]);
});

test('the time has the day when it is not today',() => {
  assert.equal(timeText(at(7,18,40),NOW),'18:40');
  assert.equal(timeText(at(12,9),NOW),'Monday, 09:00');
  assert.equal(timeText(at(12,9),NOW,{short:true}),'Mon, 09:00');
  assert.equal(timeText(at(14,9),NOW),'14 January, 09:00');
});

test('the agent goes on after the last of its used up limits',() => {
  const meters = readMeters([plan(100),{poolId:'other',meters:[{meterId:'m',usedPercent:100,resetsAt:iso(at(8,9))}]}],NOW);
  assert.equal(resetOf(meters),at(8,9));
  assert.equal(resetOf(meters,{poolId:'plan'}),at(7,18,40));
  assert.equal(resetOf(readMeters([plan(34)],NOW)),undefined);
});

function connect(answer, last, place = {agent:'claude'}) {
  let news;
  const asked = [],link = {async request(agent, method) {
    asked.push([agent,method]);
    return answer();
  }};
  const agents = {on:() => link,machineOf:machine => machine === 'here' ? undefined : machine,watchNews(method, watcher) {
    news = watcher;
    if (last) watcher({agent:'claude',params:{pools:last}});
    return () => {};
  }};
  let changes = 0,now = NOW;
  const limits = createLimits({agents,place:() => ({machine:'here',...place}),changed() { changes++; },now:() => now});
  return {limits,asked,changes:() => changes,later(ms) { now += ms; },tell:(pools, from = {agent:'claude'}) => news({...from,params:{pools}})};
}
const settled = () => new Promise(done => setTimeout(done));
const percents = ({meters}) => meters.map(({percent}) => percent);

test('the limits come from the question and from the news of any chat of the same agent',async () => {
  const {limits,asked,tell,later} = connect(() => ({pools:[plan(34)]}));
  assert.deepEqual(limits.now(),{meters:[],isReading:false});
  limits.learn();
  limits.learn();
  await settled();
  assert.deepEqual([percents(limits.now()),asked.length],[[34,61],1]);
  tell([plan(86)]);
  tell([plan(1)],{agent:'codex'});
  tell([plan(2)],{agent:'claude',machine:'server'});
  assert.deepEqual(percents(limits.now()),[86,61]);
  limits.refresh();
  later(60_000);
  limits.refresh();
  await settled();
  assert.equal(asked.length,2);
});

test('an agent without limits is asked once, and an answer without limits does not hide the known ones',async () => {
  const none = connect(() => { throw new Error('Unknown method'); });
  none.limits.learn();
  await settled();
  none.limits.learn();
  assert.deepEqual([none.limits.now(),none.asked.length,none.changes()],[{meters:[],isReading:false},1,1]);
  const known = connect(() => ({pools:[]}));
  known.tell([plan(34)]);
  known.limits.refresh();
  await settled();
  assert.deepEqual(percents(known.limits.now()),[34,61]);
});

test('a chat that opens later has the limits before it is there',() => {
  const {limits,changes} = connect(() => ({pools:[]}),[plan(34)]);
  assert.deepEqual([percents(limits.now()),changes()],[[34,61],0]);
});

const ofProvider = (id, percent) => ({...plan(percent),poolId:id + '/plan',_meta:{'app.circus/provider':{id,name:id.toUpperCase()}}});

test('a chat has only the limits of the provider of its model',() => {
  const place = {agent:'pi',provider:'one'},{limits,tell} = connect(() => ({pools:[]}),undefined,place),from = {agent:'pi'};
  const look = () => [limits.now().owner,percents(limits.now()),limits.resetOf()];
  tell([ofProvider('one',100),ofProvider('two',34)],from);
  assert.deepEqual(look(),['ONE',[100,61],at(7,18,40)]);
  place.provider = 'two';
  assert.deepEqual(look(),['TWO',[34,61],undefined]);
  place.provider = 'three';
  assert.deepEqual(look(),[undefined,[],undefined]);
  // The user turned them off.
  place.provider = 'one';
  tell([],from);
  assert.deepEqual(look(),[undefined,[],undefined]);
});

test('a failed question keeps the limits of the provider',async () => {
  const {limits,tell} = connect(() => { throw new Error('No answer'); },undefined,{agent:'pi',provider:'one'});
  tell([ofProvider('one',34)],{agent:'pi'});
  limits.refresh();
  await settled();
  assert.deepEqual(percents(limits.now()),[34,61]);
});

const text = value => [{type:'text',text:value}];
/** A chat whose turn began at NOW. look(time): what the row, the chat and the line of the turn say at this time. */
function openTurn() {
  const conversation = createConversation({folder:'/work',toClock:ms => ms});
  const line = (direction, message, time = NOW) => conversation.take({time:iso(time),direction,message});
  const update = (sessionUpdate, fields, time) => line('from_agent',{method:'session/update',params:{update:{sessionUpdate,...fields}}},time);
  function begin(id, time) {
    line('to_agent',{id,method:'session/prompt',params:{prompt:text(id)}},time);
    update('state_update',{state:'running'},time);
    update('user_message',{messageId:'m' + id,content:text(id)},time);
  }
  begin('p1',NOW);
  return {conversation,line,update,begin,look(time, resetOf) {
    conversation.markQuiet(time,false,resetOf);
    const turn = conversation.turns.at(-1),agent = agentOf(turn,{running:conversation.isBusy()}),state = shown(agent);
    return [state,word(state,agent.quiet),state === 'frozen' ? doing(agent) : '',turn.notice ?? turn.reason ?? ''];
  }};
}
const usedUp = data => ({state:'idle',stopReason:'error',error:{code:-32003,message:'You reached your limit',...(data && {data})}});
const UNTIL = ['frozen','Until 18:40','Limit until 18:40.','Limit until 18:40.'];

test('a used up limit shows until when, and after the reset the chat rests',() => {
  const {update,look,begin,conversation} = openTurn();
  update('state_update',usedUp({poolId:'plan',resetsAt:iso(at(7,18,40))}));
  assert.deepEqual(look(NOW),UNTIL);
  assert.equal(fact(agentOf(conversation.turns.at(-1))),'Limit until 18:40.');
  assert.deepEqual(look(at(7,18,40)),['','','','Limit until 18:40.']);
  assert.deepEqual(look(NOW),UNTIL);
  begin('p2',NOW + 1000);
  assert.deepEqual(look(NOW + 1000),['working','','','']);
});

test('the time can come from the limits of the agent, and without one the chat shows the failure',() => {
  const {update,look} = openTurn();
  update('state_update',usedUp());
  assert.deepEqual(look(NOW),['failed','Failed','','You reached your limit']);
  assert.deepEqual(look(NOW,() => at(7,18,40)),UNTIL);
});

test('a refused message of a used up limit shows the same',() => {
  const {line,look} = openTurn();
  line('from_agent',{id:'p1',error:{code:-32003,message:'No',data:{resetsAt:iso(at(7,18,40))}}});
  assert.deepEqual(look(NOW),UNTIL);
});

test('the wait stays when the agent tells the conversation again',() => {
  const {line,update,look} = openTurn();
  update('state_update',usedUp({resetsAt:iso(at(7,18,40))}));
  look(NOW);
  line('to_agent',{id:'r1',method:'session/resume',params:{replayFrom:{type:'start'}}});
  update('user_message',{messageId:'mp1',content:text('p1')});
  update('replay_complete');
  line('from_agent',{id:'r1',result:{}});
  update('state_update',{state:'idle'});
  assert.deepEqual(look(NOW),UNTIL);
});

test('only an agent that tries again continues by itself, until its next news',() => {
  const {update,look} = openTurn(),resetOf = () => at(7,18,40);
  assert.deepEqual(look(NOW,resetOf).slice(0,2),['working','']);
  update('notice',{severity:'warning',title:'Trying again in 60 s, 1 of 3'});
  assert.deepEqual(look(NOW,resetOf).slice(0,3),['frozen','Until 18:40','Limit until 18:40. Continues by itself.']);
  assert.deepEqual(look(NOW).slice(0,2),['working','']);
  update('agent_message',{messageId:'a1',content:text('Here')});
  assert.deepEqual(look(NOW,resetOf).slice(0,2),['working','']);
});
