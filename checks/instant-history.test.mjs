// A chat shows our history at once and never empties while its agent comes back.
// Run: node --test checks/instant-history.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load-modules.mjs';

const createRealChat = load('real/agent-change');
const LIMIT_MS = 5000;
const FOLDER = 'app.circus/folder';
/** A message whose picture takes time to read. */
const SLOW = 'A big picture';
const text = value => ({type:'text',text:value});
const user = number => ({sessionUpdate:'user_message',messageId:`u${number}`,content:[text(`Question ${number}`)]});
const reply = number => ({sessionUpdate:'agent_message',messageId:`a${number}`,content:[text(`Answer ${number}`)]});
const range = (from, to) => Array.from({length:to - from + 1},(_,i) => from + i);

async function until(check, what) {
  for (const end = Date.now() + LIMIT_MS; Date.now() < end; await new Promise(done => setTimeout(done,5))) if (check()) return;
  assert.fail('It did not happen in time: ' + what);
}
const settled = () => new Promise(done => setTimeout(done,120));

/** A host that has the history of one session, and an agent that answers only when the test lets it. */
class FakeHost {
  /** The updates of each turn. */
  turns = [];
  pageTurns = 3;
  lines = [];
  /** The messages of the user that the agent got. */
  got = [];
  resumes = [];
  /** The folder of each request to resume. */
  asked = [];
  /** Where the session is. An older host does not tell it. */
  folder;
  isBusy = false;
  #take;
  #restarts = [];
  #waiting = new Map();
  #broken = false;

  constructor(count) {
    this.turns = range(1,count).map(number => [user(number),reply(number)]);
  }
  agents = () => [{id:'pi',name:'Pi',delivers:true,options:[]}];
  on() {
    return this;
  }
  onRestart(resume) {
    this.#restarts.push(resume);
  }
  home = () => '/home/me';
  follow(agent, session, take) {
    this.#take = take;
    return () => {};
  }
  history = async () => ({lines:this.lines,since:this.lines[0]?.time});
  page = async (agent, session, before) => {
    const end = before === undefined ? this.turns.length : Number(before);
    const start = Math.max(0,end - this.pageTurns);
    return {updates:this.turns.slice(start,end).flat(),before:start ? String(start) : null};
  };
  notify() {}
  request(agent, method, params, id = crypto.randomUUID()) {
    const answer = new Promise((resolve,reject) => this.#waiting.set(id,{resolve,reject}));
    if (method === 'session/resume') {
      this.#line('to_agent',{id,method,params});
      this.resumes.push(id);
      this.asked.push(params.cwd);
    }
    if (method === 'session/prompt' && !this.#broken) {
      this.#line('to_agent',{id,method,params});
      this.got.push(params.prompt[0].text);
      this.#update({sessionUpdate:'user_message',messageId:`p${this.got.length}`,content:params.prompt});
      this.turns.push([{sessionUpdate:'user_message',messageId:`p${this.got.length}`,content:params.prompt}]);
      this.#answer(id,{});
    }
    return answer;
  }
  /** The agent answers the last request to resume, with the end of the history. */
  async connect() {
    const id = this.resumes.at(-1),{updates,before} = await this.page();
    for (const update of updates) this.#update(update);
    this.#update({sessionUpdate:'replay_complete',_meta:{'app.circus/history':{before}}});
    this.#update({sessionUpdate:'state_update',state:this.isBusy ? 'running' : 'idle'});
    this.#answer(id,this.folder ? {_meta:{[FOLDER]:this.folder}} : {});
  }
  /** The agent goes on in another folder. */
  move(folder) {
    this.folder = folder;
    this.#update({sessionUpdate:'session_info_update',_meta:{[FOLDER]:folder}});
  }
  refuse(message) {
    const id = this.resumes.at(-1);
    this.#line('from_agent',{id,error:{message}});
    this.#waiting.get(id).reject(new Error(message));
  }
  lose() {
    this.#take({time:new Date().toISOString(),direction:'host',text:'Lost the connection to the keeper'});
  }
  /** The next requests reach nobody until `restart`. */
  end() {
    this.#broken = true;
  }
  restart() {
    this.#broken = false;
    for (const {reject} of this.#waiting.values()) reject(Object.assign(new Error('The agent host restarted'),{isRestart:true}));
    this.#waiting.clear();
    for (const resume of this.#restarts) resume();
  }
  #answer(id, result) {
    this.#line('from_agent',{id,result});
    this.#waiting.get(id)?.resolve(result);
    this.#waiting.delete(id);
  }
  #update(update) {
    this.#line('from_agent',{method:'session/update',params:{update}});
  }
  #line(direction, message) {
    this.#take?.({time:new Date().toISOString(),direction,message});
  }
}

function open(host, saved = {}) {
  const drawn = [],errors = [],places = [],state = {harness:'pi',folder:'~'};
  const real = createRealChat({
    links:host,saved:'s1',state,terminals:{get() {}},clock:Date,
    pictures:{async toContent(value) {
      if (value === SLOW) await settled();
      return [text(value)];
    }},
    ui:{changed:() => draw(),failed:assert.fail,connected:error => errors.push(error?.message),moved:() => places.push(state.folder)}
  });
  const users = () => real.conversation.turns.map(turn => turn.user);
  const draw = () => drawn.push(users());
  const opened = real.restore({...saved,shown:draw});
  opened.catch(() => {});
  return {real,drawn,errors,places,users,opened};
}
const questions = (from, to) => range(from,to).map(number => `Question ${number}`);

test('the end of our history shows at once, and an agent that never answers changes nothing',async () => {
  const {real,drawn,users} = open(new FakeHost(9));
  await until(() => drawn.length,'the page');
  assert.deepEqual(drawn[0],questions(7,9));
  await settled();
  assert.equal(real.connecting(),true);
  await real.loadOlder();
  assert.deepEqual(users(),questions(4,9),'older parts come without the agent too');
});

test('a chat that sleeps shows its history and wakes with the next message',async () => {
  const host = new FakeHost(4),{real,users,opened} = open(host,{asleep:true});
  await opened;
  await settled();
  real.choose('level','high');
  await settled();
  assert.deepEqual([users(),host.resumes.length,real.connecting()],[questions(2,4),0,false]);
  real.send('Wake up');
  await until(() => host.resumes.length,'the start');
  await host.connect();
  await until(() => host.got.length,'the message');
  assert.deepEqual([host.got,users()],[['Wake up'],[...questions(2,4),'Wake up']]);
});

test('the chat never empties and keeps its turns when its agent comes back after long work',async () => {
  const host = new FakeHost(6),{real,drawn,users,opened} = open(host);
  await until(() => host.resumes.length,'the first request');
  await host.connect();
  await opened;
  const known = [...real.conversation.turns];

  // The agent went on for longer than one part of the history.
  host.turns.push(...range(7,14).map(number => [user(number),reply(number)]));
  drawn.length = 0;
  host.lose();
  await until(() => host.resumes.length === 2,'the second request');
  await settled();
  await host.connect();
  await until(() => users().length > 3,'what was missed');
  await settled();
  assert.deepEqual(users(),questions(4,14));
  assert.ok(known.every((turn, i) => real.conversation.turns[i] === turn),'the turns from before are the same');
  const states = new Set(drawn.map(state => state.join()));
  assert.deepEqual([...states],[questions(4,6).join(),questions(4,14).join()],'everything that was missed comes in one step');
});

test('a chat that opens during a replay is connected when the parts between are there',async () => {
  const host = new FakeHost(6),request = {id:'r0',method:'session/resume',params:{replayFrom:{type:'start'}}};
  // The window before this one asked for the replay.
  host.lines = [{time:new Date().toISOString(),direction:'to_agent',message:request}];
  host.resumes.push(request.id);
  const {real,users} = open(host);
  await until(() => users().length === 3,'the page');
  await settled();
  host.turns.push(...range(7,14).map(number => [user(number),reply(number)]));
  await host.connect();
  await until(() => users().length === 11,'what was missed');
  await until(() => !real.connecting(),'the connection');
  assert.equal(host.resumes.length,1);
});

test('a turn that went on without the host gets its new part and no text twice',async () => {
  const host = new FakeHost(3),{real,opened} = open(host);
  await until(() => host.resumes.length,'the first request');
  host.isBusy = true;
  await host.connect();
  await opened;
  assert.equal(real.conversation.isBusy(),true);
  host.turns[2].push({sessionUpdate:'agent_message',messageId:'a4',content:[text('More')]});
  host.isBusy = false;
  host.lose();
  await until(() => host.resumes.length === 2,'the second request');
  await host.connect();
  await until(() => !real.conversation.isBusy(),'the end of the work');
  assert.deepEqual(real.conversation.turns[2].responses.map(({text}) => text),['Answer 3','More']);
});

test('messages wait for the agent, and it gets each of them once and in order',async () => {
  const host = new FakeHost(3),{real,users} = open(host);
  for (const message of ['One','Two','Three']) real.send(message);
  await until(() => host.resumes.length,'the first request');
  await settled();
  assert.deepEqual([host.got,users().at(-1),real.conversation.queue.map(({value}) => value)],[[],'One',['Two','Three']]);

  // The host ends before its agent answers.
  host.restart();
  await until(() => host.resumes.length === 2,'the second request');
  await host.connect();
  await until(() => host.got.length === 3,'the messages');
  await settled();
  assert.deepEqual([host.got,users()],[['One','Two','Three'],[...questions(1,3),'One','Two','Three']]);
  assert.equal(real.conversation.queue.length,0);
});

test('a message that the host lost before it wrote it down goes to the next one',async () => {
  const host = new FakeHost(3),{real,users,opened} = open(host);
  await until(() => host.resumes.length,'the first request');
  await host.connect();
  await opened;
  host.end();
  real.send('Hello');
  await settled();
  host.restart();
  await until(() => host.resumes.length === 2,'the second request');
  await host.connect();
  await until(() => host.got.length,'the message');
  await settled();
  assert.deepEqual([host.got,users()],[['Hello'],[...questions(1,3),'Hello']]);
});

test('messages that the host lost together go to the next one in their order',async () => {
  const host = new FakeHost(3),{real,opened} = open(host);
  await until(() => host.resumes.length,'the first request');
  await host.connect();
  await opened;
  host.end();
  for (const message of [SLOW,'Two','Three']) real.send(message);
  await settled();
  await settled();
  host.restart();
  await until(() => host.resumes.length === 2,'the second request');
  await host.connect();
  await until(() => host.got.length === 3,'the messages');
  assert.deepEqual(host.got,[SLOW,'Two','Three']);
});

test('a chat follows its agent to another folder and goes on with the same session there',async () => {
  const host = new FakeHost(3),{real,places,opened} = open(host);
  await until(() => host.resumes.length,'the first request');
  host.folder = '/home/me/dev/shop';
  await host.connect();
  await opened;
  assert.deepEqual(places,['~/dev/shop'],'it moved while no chat was open');
  host.move('/srv/shop');
  assert.deepEqual(places,['~/dev/shop','/srv/shop']);
  real.send('Hello');
  await until(() => host.got.length,'the message');
  assert.equal(host.resumes.length,1,'the session is still the same one');
  host.restart();
  await until(() => host.resumes.length === 2,'the second request');
  await host.connect();
  await settled();
  assert.deepEqual([host.asked,places.length],[['~','/srv/shop'],2]);
});

test('messages go back to the user when the agent does not start, and the history stays',async () => {
  const host = new FakeHost(3),{real,errors,users} = open(host);
  for (const message of ['One','Two']) real.send(message);
  await until(() => host.resumes.length,'the first request');
  host.refuse('No such program');
  await until(() => real.conversation.returned.length === 2,'the messages');
  await settled();
  assert.deepEqual(real.conversation.returned.map(({value}) => value),['One','Two']);
  assert.deepEqual([users(),host.got,host.resumes.length,real.connecting()],[questions(1,3),[],1,false]);
  assert.deepEqual(errors,['No such program']);
});
