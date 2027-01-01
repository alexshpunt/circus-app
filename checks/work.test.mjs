// What `circus work` tells Circus, and when an agent that stops gets a reminder.
import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import addWork from '../src/built-in/work/core.ts';

const startWork = createRequire(import.meta.url)('../src/built-in/work/index.js');
const CHAT = {agent:'pi',session:'s1'},SHOP = {number:'SHOP-42',title:'Keep the cart',verification:'',is_yours:true};

/** The core with one chat in the terminal t1. world: what the host and the terminals tell now. */
function chat() {
  const entries = [],commands = new Map(),names = [];
  const world = {task:null,isHelper:false,isDone:false,terminals:[],messages:[],clowns:[],routines:[]};
  let hear;
  const answers = {
    'GET /entries':() => entries,
    'POST /entries':body => entries.push(body),
    'POST /tasks/own':() => ({task:world.task,is_helper:world.isHelper}),
    'POST /tasks/take':() => world.task = SHOP,
    'POST /tasks/end':body => (world.ended = body,world.task = null),
    'POST /titles':({title}) => names.push(title),
    'GET /chats/done':() => world.isDone ? [CHAT] : [],
    'POST /chats/done':() => world.isDone = true,
    'GET /clowns':() => world.clowns,
    'GET /routines':() => world.routines,
    'GET /sessions/s1/terminal':() => ({terminal:'t1'}),
    'POST /blocks':() => world.messages.length ? [{messages:world.messages}] : [],
  };
  addWork({
    addCommand:(usage,command) => commands.set(usage.replace(/ ?[<[].*/,''),command),
    ownChat:async () => CHAT,
    ownAgent:async () => 't1',
    call:async () => ({terminals:[{address:'t1',parent:null,cwd:'/clowns/Pip',state:'live',status:'idle'},...world.terminals]}),
    host:async (method,path,body) => answers[`${method} ${path.split('?')[0]}`](body),
    run:async argv => ({text:`All of ${argv.join(' ')}`,json:{number:argv[2]}}),
    on:(event,listener) => hear = listener,
  });
  return {
    world,entries,names,
    run:(name,args = {}) => commands.get(name).run(args,{}),
    /** The user writes, and the agent stops. */
    stop() {return hear({...CHAT,byUser:true})},
    /** Something else woke the agent, and it stops. */
    stopAgain() {return hear({...CHAT,byUser:false})},
    userWrites() {world.isDone = false},
  };
}
const GOAL = 'After a reload the cart has its items';
const program = address => ({address,parent:'t1',state:'live',status:null});

test('each part is optional, and a part that is left out stays',async () => {
  const one = chat();
  await one.run('work',{title:'Cart'});
  assert.equal(one.entries.at(-1).context,'');
  await one.run('work',{goal:GOAL});
  assert.deepEqual(one.names,['Cart']);
  assert.match(one.entries.at(-1).context,/After a reload/);
  assert.match((await one.run('work',{title:'The cart'})).text,/goal is from before/);
  assert.match((await one.run('work')).text,/Name: The cart\nGoal: After a reload/);
  await one.run('work',{goal:'none'});
  assert.equal((await one.run('work')).text,'Name: The cart');
});

test('a task gives the name and the goal, and needs a verification at its end',async () => {
  const one = chat();
  await one.run('work',{goal:GOAL});
  const taken = await one.run('work',{task:'SHOP-42'});
  assert.match(taken.text,/All of tasks show SHOP-42/);
  assert.deepEqual([taken.json.task,taken.json.whole_task],['SHOP-42',{number:'SHOP-42'}]);
  assert.deepEqual(one.names,['SHOP-42: Keep the cart']);
  assert.doesNotMatch((await one.run('work')).text,/Goal/);
  await assert.rejects(one.run('work',{goal:GOAL}),/the task is the goal/);
  await assert.rejects(one.run('work done'),/how you checked/);
  assert.equal(one.world.isDone,false);
  await one.run('work done',{verification:'Two cups after a reload'});
  assert.equal(one.world.ended.verification,'Two cups after a reload');
  assert.equal(one.world.isDone,true);
});

test('an agent that told nothing gets one reminder for each message of the user',async () => {
  const one = chat();
  assert.match((await one.stop()).text,/does not know what this chat works on/);
  assert.equal(await one.stopAgain(),undefined);
  assert.ok(await one.stop());
});

test('a goal and a task bring a reminder, and only a name does not',async () => {
  const one = chat();
  await one.run('work',{title:'Why the cart gets empty'});
  assert.equal(await one.stop(),undefined);
  await one.run('work',{goal:GOAL});
  assert.match((await one.stop()).text,/still open:\nAfter a reload/);
  await one.run('work',{task:'SHOP-42'});
  assert.match((await one.stop()).text,/SHOP-42: Keep the cart[^]*--verification/);
});

test('after the end of the work, silence counts again, but not in a chat with only a name',async () => {
  const one = chat();
  await one.run('work',{title:'Cart',goal:GOAL});
  await one.run('work done');
  assert.equal(await one.stop(),undefined);
  one.userWrites();
  assert.ok(await one.stop());
  await one.run('work',{title:'Why it happened'});
  await one.run('work done');
  one.userWrites();
  assert.equal(await one.stop(),undefined);
});

test('a wait is silent, and the stop after it brings the reminder',async () => {
  const one = chat();
  await one.run('work',{goal:GOAL});
  await one.run('work wait',{reason:'the key of the shop'});
  assert.equal(await one.stop(),undefined);
  assert.ok(await one.stopAgain());
  assert.equal(await one.stopAgain(),undefined);
});

test('Circus sees a new program, a helper at work and an open question by itself',async () => {
  const one = chat();
  await one.run('work',{goal:GOAL});
  one.world.terminals = [program('t2')];
  assert.equal(await one.stop(),undefined);
  // It runs on, such as a server, so nobody waits for it.
  assert.ok(await one.stop());
  one.world.terminals = [{...program('t3'),status:'working'}];
  assert.equal(await one.stop(),undefined);
  one.world.terminals = [{...program('t3'),status:'idle'},{...program('t4'),parent:'t9'}];
  assert.ok(await one.stopAgain());

  one.world.messages = [{from_user:false,text:'Look:\n```question\nWhich color?\n```'}];
  assert.equal(await one.stop(),undefined);
  one.world.messages.push({from_user:true,text:'Blue'});
  assert.ok(await one.stop());
  one.world.messages = [{from_user:false,text:'```question background\nWhich color?\n```'}];
  assert.ok(await one.stop());
});

test('a helper and a clown get no reminder',async () => {
  const helper = chat(),clown = chat(),routine = chat(),moved = chat();
  // The task of its owner is not its own.
  Object.assign(helper.world,{isHelper:true,task:{...SHOP,is_yours:false}});
  clown.world.clowns = [{session:'s1'}];
  assert.equal(await helper.stop(),undefined);
  routine.world.routines = [{runs:[{session:null},{session:'s1'}]}];
  // It has another agent since a moment, so only its home tells who it is.
  moved.world.clowns = [{session:'former',folder:'/clowns/Pip'}];
  for (const one of [clown,routine,moved]) assert.equal(await one.stop(),undefined);
});

test('a voice conversation gets no reminder, also not for a goal',async () => {
  const one = chat(),handlers = new Map(),state = {isTalking:false};
  startWork({
    on:(event,run) => handlers.set(event,run),
    message:{isTalking:() => state.isTalking},
    chat:{addEntry:async (type,data) => {
      if (state.isNew) throw new Error('The chat has not started yet');
      one.entries.push({data});
    }},
  });
  await one.run('work',{goal:GOAL});
  Object.assign(state,{isTalking:true,isNew:true});
  await handlers.get('conversation')();
  state.isNew = false;
  await new Promise(done => setTimeout(done,1200));
  assert.equal(await one.stop(),undefined);
  state.isTalking = false;
  await handlers.get('conversation')();
  assert.match((await one.stop()).text,/After a reload/);
});
