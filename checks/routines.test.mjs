// The routines of the clowns, against a stand-in for Circus Core and without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load-modules.mjs';

const createRoutines = load('clowns/routines'),{liveRun,changedParts} = createRoutines,{words,say,away} = load('clowns/schedule');
const run = about => ({id:'r1',routine:'mail',agent:'pi',session:'s1',started:'2027-01-04T08:00:00Z',ended:'2027-01-04T08:01:00Z',state:'done',important:false,text:'',...about});

/** Circus Core with one routine. core.meets(): once, right before the next change. */
function createCore() {
  const core = {sent:[],routine:{id:'mail',version:1,clown:'pip',name:'Mail',paused:null,next:'2027-01-05T08:00:00Z',edit:null,runs:[run()]},
    async ask({method,path,body}) {
      if (core.isOld) return {status:404};
      if (method === 'GET') return {status:200,body:core.routine ? [structuredClone(core.routine)] : []};
      core.sent.push([method,path,body]);
      core.meets?.();
      core.meets = undefined;
      const version = body?.version ?? new URLSearchParams(path.split('?')[1]).get('version');
      if (version != null && +version !== core.routine.version) return {status:409,body:{error:'stale'}};
      if (path.endsWith('/run') && core.refuses) return {status:400,body:{error:core.refuses}};
      if (method === 'PATCH') Object.assign(core.routine,{paused:body.on ? null : 'user',version:core.routine.version + 1});
      if (method === 'DELETE') core.routine = undefined;
      return {status:200,body:null};
    }};
  return core;
}
async function open(core) {
  let changes = 0;
  const routines = createRoutines({ask:core.ask,changed:() => {changes++}});
  await routines.read();
  return {routines,changes:() => changes};
}

test('a window shows the routines of a clown with times as numbers',async () => {
  const {routines} = await open(createCore()),[mail] = routines.of('pip');
  assert.equal(mail.next,Date.parse('2027-01-05T08:00:00Z'));
  assert.equal(mail.runs[0].at,Date.parse('2027-01-04T08:01:00Z'));
  assert.deepEqual(routines.of('coco'),[]);
});
test('an older Circus Core has no routines',async () => {
  const core = createCore();
  core.isOld = true;
  assert.deepEqual((await open(core)).routines.of('pip'),[]);
});
test('a switch and a deletion go on after a change of another window',async () => {
  const core = createCore(),{routines} = await open(core);
  core.meets = () => {core.routine.version = 5};
  await routines.turn('mail',false);
  assert.equal(routines.get('mail').paused,'user');
  core.meets = () => {core.routine.version = 9};
  await routines.remove('mail');
  assert.equal(routines.get('mail'),undefined);
  assert.equal(core.sent.length,4);
});
test('Undo never takes back a change that the user did not see',async () => {
  const core = createCore(),{routines} = await open(core);
  core.meets = () => Object.assign(core.routine,{version:2,name:'News'});
  await assert.rejects(routines.undo('mail'),/stale/);
  assert.equal(core.sent.length,1);
  assert.equal(routines.get('mail').name,'News','the window shows the newer change');
});
test('an action shows at once, runs once and tells why it failed',async () => {
  const core = createCore(),{routines} = await open(core);
  core.refuses = 'It runs already';
  const first = routines.start('mail');
  assert.equal(routines.pending('mail'),'start');
  await routines.start('mail');
  await assert.rejects(first,/It runs already/);
  assert.equal(core.sent.length,1);
  assert.equal(routines.pending('mail'),undefined);
});
test('a run that waits for the user goes on',() => {
  assert.equal(liveRun({runs:[run()]}),undefined);
  assert.equal(liveRun({runs:[run({state:'waiting'}),run()]}).state,'waiting');
});
test('the change of a clown names its parts',() => {
  const before = {name:'Mail',when:{kind:'every',count:1,unit:'hours'},tell:'all'};
  assert.deepEqual(changedParts({...before,when:{kind:'every',count:2,unit:'hours'},tell:'failures',edit:{before}}),['when it starts','what it tells you']);
});
test('a schedule in words',() => {
  assert.equal(words({kind:'every',count:1,unit:'hours'}),'Every hour');
  assert.equal(words({kind:'every',count:30,unit:'minutes'}),'Every 30 minutes');
  assert.equal(words({kind:'days',days:[1,2,3,4,5],time:'08:00'}),'Weekdays at 08:00');
  assert.equal(words({kind:'days',days:[0],time:'08:00'}),'Sundays at 08:00');
  assert.equal(words({kind:'days',days:[1,3],time:'08:00'}),'Mon, Wed at 08:00');
  assert.equal(words({kind:'once',date:'2027-01-05',time:'09:00'}),'Once on 5 Jan at 09:00');
  const now = +new Date(2027,0,4,12);
  assert.equal(say(+new Date(2027,0,5,9),now),'tomorrow at 09:00');
  assert.equal(say(+new Date(2027,0,3,9),now),'yesterday at 09:00');
  assert.equal(away(125 * 60_000),'in 2 h 5 min');
});
