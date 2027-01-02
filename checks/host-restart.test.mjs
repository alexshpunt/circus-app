// The agent host ends and another one takes its place, here and on other machines.
// Run: node --test checks/host-restart.test.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http2';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after, beforeEach } from 'node:test';
import { Core } from '../src/real/core.mjs';
import { AgentHosts } from '../src/real/hosts.mjs';
import { writeHc } from './lib/fake-hc.mjs';
import { load } from './load-modules.mjs';

const SESSION = 's1';
const LIMIT_MS = 10000;
const link = readFileSync(new URL('../src/real/link.js',import.meta.url),'utf8');
const connectAgents = new Function('window',link + ';return connectAgents')({});
const createChat = load('real/agent-change');

const root = mkdtempSync(join(tmpdir(),'circus-hosts-'));
// The hosts and the pages of a test go on after it, so each test has its own machines.
let folder;
beforeEach(() => {
  folder = mkdtempSync(join(root,'test-'));
  writeHc(folder);
});
after(() => rmSync(root,{recursive:true}));

/** Plays a host with one Pi whose only session has one answer. */
class FakeHost {
  #server = createServer((request,response) => this.#serve(request,response));
  #connections = new Set();
  #lines = [];
  #reader;
  /** The first line that the journal still has. */
  first = 1;
  /** Pi works, so a message waits in its queue. */
  isBusy = false;
  /** The messages of the user in our own history. */
  stored = [];
  /** The past of the journal does not end. */
  isEndless = false;
  received = [];
  /** The texts that the user sent, with their sessions. */
  prompts = [];
  /** Holds a message back on its way, such as a long one. Resolves with true when the host refuses it. */
  delay = async () => false;
  settings = {summaries:{enabled:true,prompt:null,agents:{}}};
  resumes = [];
  /** The chats that agents started. A host from before them has none. */
  helpers;
  /** What each terminal of the agent printed. */
  outputs = {};
  /** The terminals of the user. A host from before them has none, and one that just started does not know them yet. */
  shells;
  /** How often the host looked for the extensions of its machine. */
  searches = 0;
  /** The requests that gave a helper back to its owner. */
  givenBack = [];
  /** Answers a search. A host from before the search has none. */
  search;
  /** What each window brought: {version, extensions}. */
  brought = [];
  /** The packages of the extensions: [{name, packages: {name: {folder, problem}}}]. A host from before them has none. */
  extensions;
  /** What extensions stored. A host from before them has no place for it. */
  entries;
  /** Answers a request to the shared list with {status, body}. A host from before the list has none. */
  list;
  /** What the chats of a machine need: (wanted) => share. A host from before the instructions of projects has none. */
  share;
  /** The instructions of projects from another computer. Such an older host takes none. */
  projects;

  constructor(journal, answer) {
    this.journal = journal;
    this.answer = answer;
    this.#server.on('session',connection => {
      this.#connections.add(connection);
      connection.on('close',() => this.#connections.delete(connection));
    });
  }
  async listen(machine = 'here') {
    await new Promise(done => this.#server.listen(join(folder,machine),done));
    return this;
  }
  async end() {
    const closed = new Promise(done => this.#server.close(done));
    this.disconnect();
    await closed;
  }
  /** The way to the host breaks, and the host works on. */
  disconnect() {
    this.#reader = undefined;
    for (const connection of this.#connections) connection.destroy();
  }

  say(messageId, text) {
    this.#update({sessionUpdate:'agent_message',messageId,content:[{type:'text',text}]});
  }

  async #serve(request, response) {
    if (request.url === '/agents') {
      this.searches++;
      return response.end(JSON.stringify([{id:'pi',name:'Pi'},...this.added ?? []]));
    }
    if (request.url.endsWith('/give-back')) {
      this.givenBack.push(request.url);
      return response.writeHead(204).end();
    }
    if (request.url.startsWith('/terminals/')) {
      const output = this.outputs[decodeURIComponent(request.url.split('/')[2])];
      return output === undefined ? response.writeHead(404).end('This terminal is gone') : response.end(output);
    }
    if (request.url.startsWith('/shells')) return this.#serveShells(request,response);
    if (request.url === '/chats/done') return this.done ? response.end(JSON.stringify(this.done)) : response.writeHead(404).end();
    if (request.url.startsWith('/helpers')) return this.#listHelpers(request.url,response);
    if (request.url === '/folders?within=') return response.end(JSON.stringify({home:'/home/user',folders:['app']}));
    if (request.url === '/journal?native=false') {
      response.writeHead(200,{'content-type':'text/event-stream','circus-journal':this.journal,...(this.first > 1 && {'circus-journal-first':this.first})});
      response.write(': open\n\n');
      this.#reader = response;
      this.isRead = true;
      if (this.isEndless) this.#tellForever(response);
      const lastSeen = Number(request.headers['last-event-id']);
      this.#lines.filter(line => line.seq > lastSeen && (line.seq >= this.first || line.isLasting)).forEach(line => this.#show(line));
      await this.pastEnds;
      if (!this.isEndless) response.write(': caught up\n\n');
      return;
    }
    if (request.url === '/extensions') return this.extensions ? response.end(JSON.stringify(this.extensions)) : response.writeHead(404).end();
    if (request.url === '/settings' && request.method === 'GET') return response.end(JSON.stringify({settings:this.settings,defaultPrompt:'Name the work'}));
    let body = '';
    for await (const part of request.setEncoding('utf8')) body += part;
    if (request.url === '/settings') return this.#changeSettings(JSON.parse(body),response);
    if (request.url.startsWith('/extensions?')) {
      this.brought.push({version:new URL(request.url,'http://agents').searchParams.get('version'),extensions:JSON.parse(body)});
      return response.writeHead(204).end();
    }
    if (request.url === '/instructions/share') return this.share ? response.end(JSON.stringify(this.share(JSON.parse(body)))) : response.writeHead(404).end();
    if (request.url === '/instructions/brought') {
      if (!this.projects) return response.writeHead(404).end();
      this.projects.push(JSON.parse(body));
      return response.end('{}');
    }
    if (request.url.startsWith('/list')) {
      const {status,body:answer} = this.list?.({method:request.method,path:request.url,...(body && {body:JSON.parse(body)})}) ?? {status:404};
      return response.writeHead(status).end(answer && JSON.stringify(answer));
    }
    if (request.url === '/entries') {
      if (!this.entries) return response.writeHead(404).end();
      this.entries.push(JSON.parse(body));
      return response.end('{"id":"e1"}');
    }
    if (request.url.startsWith('/entries?')) {
      if (!this.entries) return response.writeHead(404).end();
      const type = new URL(request.url,'http://agents').searchParams.get('type');
      return response.end(JSON.stringify(this.entries.filter(entry => entry.type === type).map(({data}) => ({customType:type,data}))));
    }
    if (request.url === '/blocks') {
      const {language,sessions} = JSON.parse(body);
      return response.end(JSON.stringify(sessions.map(place => ({...place,messages:[{from_user:false,id:'a1',text:language}]}))));
    }
    if (request.url.startsWith('/agents/pi/prompts?')) return response.writeHead(404).end();
    if (request.url === '/search') return this.search ? this.search(JSON.parse(body),response) : response.writeHead(404).end();
    if (request.url === '/agents/pi/history') return response.end(JSON.stringify(this.#page(JSON.parse(body))));
    const message = JSON.parse(body);
    if (await this.delay(message)) return response.writeHead(502).end('Pi did not start');
    response.writeHead(202).end();
    this.#take(message);
  }
  async #serveShells(request, response) {
    if (this.shells === undefined) return response.writeHead(404).end();
    if (request.method === 'GET') return response.end(JSON.stringify(this.shells));
    if (request.method === 'DELETE') {
      this.tellShells(this.shells.filter(({id}) => !request.url.endsWith(id)));
      return response.writeHead(204).end();
    }
    let body = '';
    for await (const part of request.setEncoding('utf8')) body += part;
    const {id,chat,folder} = JSON.parse(body);
    if (folder === '/gone') return response.writeHead(502).end('no folder /gone');
    const shell = {id,chat,number:1,started_at:'2026-12-28T12:00:00Z',ended_at:null,exit_code:null};
    this.tellShells([...this.shells,shell]);
    response.end(JSON.stringify(shell));
  }
  #listHelpers(path, response) {
    const list = path === '/helpers' ? this.helpers : this.closed;
    if (list) response.end(JSON.stringify(list));
    else response.writeHead(404).end();
    // One more helper closes before the next question.
    const next = this.closesNext;
    this.closesNext = undefined;
    if (next) this.closeHelper(next);
  }
  #page({session}) {
    const updates = this.stored.map(value => ({sessionUpdate:'user_message',messageId:value,content:[{type:'text',text:value}]}));
    return {updates:session === SESSION ? updates : [],before:null};
  }
  #changeSettings(settings, response) {
    if (typeof settings.summaries?.enabled !== 'boolean') return response.writeHead(400).end('These are no settings');
    if (settings.instructions === undefined && this.settings.instructions !== undefined) settings.instructions = this.settings.instructions;
    this.settings = settings;
    response.writeHead(204).end();
  }
  #take(message) {
    this.received.push(message.method);
    this.#add('to_agent',message);
    if (message.method === 'session/prompt') return this.#prompt(message);
    if (message.method !== 'session/resume') return;
    this.resumes.push(message.params.replayFrom);
    const content = [{type:'text',text:this.answer}];
    this.#update({sessionUpdate:'user_message',messageId:'u1',content:[{type:'text',text:'Hello'}]});
    this.#update({sessionUpdate:'agent_message',messageId:'a1',content});
    this.#update({sessionUpdate:'replay_complete'});
    if (this.isBusy) this.#update({sessionUpdate:'state_update',state:'running'});
    this.#add('from_agent',{id:message.id,result:{}});
  }
  /** A host knows only the sessions that a chat resumed there. */
  #prompt({id,params}) {
    this.prompts.push(`${params.sessionId}: ${params.prompt[0].text}`);
    if (this.isBusy) return;
    if (!this.resumes.length) return this.#add('from_agent',{id,error:{message:'No such session'}});
    this.#update({sessionUpdate:'user_message',messageId:id,content:params.prompt});
    this.#add('from_agent',{id,result:{}});
  }
  #tellForever(response) {
    const timer = setInterval(() => this.#add('host',undefined,'Still here'),20);
    response.on('close',() => clearInterval(timer));
  }
  #update(update) {
    this.#add('from_agent',{method:'session/update',params:{sessionId:SESSION,update}});
  }
  /** The agent tells something that belongs to no session. */
  tell(method, params) {
    this.#add('from_agent',{method,params});
  }
  /** An agent or a window changes the instructions for all projects. */
  instruct(text) {
    this.settings.instructions = text;
    this.#add('host',{method:'_circus/work_changed',params:{topic:'instructions'}});
  }
  /** The host loses the agent, which works on. */
  lose() {
    this.#add('host',undefined,`Lost the connection to the keeper (session ${SESSION})`);
  }
  closeHelper({agent,session}) {
    this.helpers = this.helpers.filter(helper => helper.session !== session);
    this.closed = [...this.closed ?? [],{agent,session}];
    this.#add('host',{method:'_circus/helpers_changed',params:{agent,session}});
  }
  tellShells(shells) {
    this.shells = shells;
    this.#add('host',{method:'_circus/shells_changed',params:{}});
  }
  notify(notice) {
    this.#add('host',{method:'_circus/shell_notified',params:notice});
  }
  finish(...done) {
    this.done = done;
    this.#add('host',{method:'_circus/done_changed',params:{sessionId:SESSION}});
  }
  startHelper(helper) {
    this.helpers = [...this.helpers,helper];
    this.#add('host',{method:'_circus/helpers_changed',params:helper});
  }
  changeList() {
    this.#add('host',{method:'_circus/list_changed',params:{rev:1}});
  }
  /** Removes the old files of the journal. The messages without an answer stay. */
  forget() {
    const answered = new Set(this.#lines.map(({message}) => !message?.method && message?.id));
    for (const line of this.#lines) line.isLasting = line.message?.method === 'session/prompt' && !answered.has(line.message.id);
    this.first = this.#lines.length + 1;
  }
  #add(direction, message, text) {
    const line = {seq:this.#lines.length + 1,time:new Date().toISOString(),agent:'pi',direction,message,text};
    this.#lines.push(line);
    this.#show(line);
  }
  #show(line) {
    this.#reader?.write(`data: ${JSON.stringify(line)}\n\n`);
  }
}

async function until(check) {
  for (const end = Date.now() + LIMIT_MS; Date.now() < end; await new Promise(done => setTimeout(done,10))) if (check()) return;
  assert.fail('It did not happen in time');
}
const pause = ms => new Promise(done => setTimeout(done,ms));
function connectPage(extensions = () => []) {
  const hosts = new AgentHosts({core:new Core({program:join(folder,'circus'),version:''}),extensions});
  let take;
  const send = message => take(message);
  const agents = connectAgents({listen:receive => {take = receive;},post:message => hosts.receive(message,send)},7);
  return {agents,join:() => hosts.join(send)};
}
async function openAgents() {
  const {agents,join} = connectPage();
  await join();
  return agents;
}
const openChat = (agents, machine, {unsent,offered,toContent = async text => [{type:'text',text}]} = {}) => createChat({
  links:agents,saved:SESSION,unsent,offered,state:{machine,harness:'pi',folder:'~/dev/app'},terminals:{get() {}},clock:{now:Date.now},
  pictures:{toContent},
  ui:{changed() {},failed:assert.fail,connected() {}}
});
const questions = chat => chat.conversation.turns.map(({user}) => user);
async function openWindow(machine) {
  const agents = await openAgents(),chat = openChat(agents,machine);
  await chat.restore();
  const answers = () => chat.conversation.turns.map(({responses}) => responses.map(({text}) => text).join('')).join('|');
  return {agents,chat,answers};
}

// The follow of the journal has no end of its own.
after(() => setImmediate(() => process.exit()));

test('the settings of the host come to the window, and a refused change goes back',async () => {
  const host = await new FakeHost('settings','Hi').listen(),{agents} = await openWindow();
  assert.deepEqual([agents.settings(),agents.defaultPrompt()],[host.settings,'Name the work']);
  const seen = [];
  agents.watch(() => seen.push(agents.settings().summaries?.enabled));
  const off = {summaries:{enabled:false,prompt:null,agents:{}}};
  const saved = agents.changeSettings(off);
  assert.deepEqual(seen,[false],'the window waits for the host');
  await saved;
  assert.deepEqual(host.settings,off);
  await assert.rejects(agents.changeSettings({}));
  assert.deepEqual(agents.settings(),off);
});

test('our history comes while the past of the journal is still read',async () => {
  const host = new FakeHost('endless','Hi');
  host.isEndless = true;
  host.stored = ['Hello'];
  await host.listen();
  const {agents,join} = connectPage();
  let isPastRead = false;
  agents.learned.then(() => {isPastRead = true;});
  await join();
  await agents.opened;
  const page = await agents.page('pi',SESSION);
  assert.deepEqual([page.updates.map(({messageId}) => messageId),page.before,isPastRead],[['Hello'],null,false]);
});

test('a message of no session that nobody reads leaves one line in the log',async t => {
  const host = await new FakeHost('unread','Hi').listen(),{answers} = await openWindow();
  const {mock} = t.mock.method(console,'warn',() => {});
  host.tell('_vendor/account',{});
  host.tell('_vendor/account',{});
  host.say('a1','Hi again');
  await until(() => answers() === 'Hi again');
  assert.equal(mock.calls.filter(({arguments:[line]}) => line.includes('_vendor/account')).length,1);
});

test('what an agent tells about itself reaches each page, also one that opens later',async () => {
  const host = await new FakeHost('news','Hi').listen(),first = connectPage();
  const watch = agents => {
    const heard = [];
    agents.watchNews('_vendor/account',({agent,machine,params}) => heard.push([agent,machine,params.name]));
    return heard;
  };
  const early = watch(first.agents);
  await first.join();
  await first.agents.learned;
  for (const name of ['Ada','Grace']) host.tell('_vendor/account',{name});
  await until(() => early.length === 2);
  assert.deepEqual(early,[['pi',undefined,'Ada'],['pi',undefined,'Grace']]);

  const later = await openAgents();
  await later.learned;
  assert.deepEqual(watch(later),[['pi',undefined,'Grace']]);
  // The list of the agents comes again, and it repeats the last one.
  host.tellShells([]);
  await until(() => first.agents.shells());
  assert.equal(early.length,2);
});

test('a chat finds its agent again when the host loses it',async () => {
  const host = await new FakeHost('lost','Hi').listen(),{answers} = await openWindow();
  assert.equal(answers(),'Hi');
  host.answer = 'Hi and more';
  host.lose();
  await until(() => answers() === 'Hi and more');
  assert.equal(host.resumes.length,2);
});

test('an open chat goes on in the next host, and a closed one stays closed',async () => {
  const first = new FakeHost('first','Hi'),second = new FakeHost('second','Hi and more'),third = new FakeHost('third','');
  await first.listen();
  const {agents,chat,answers} = await openWindow();
  assert.equal(answers(),'Hi');

  const unanswered = assert.rejects(agents.request('pi','session/list',{}),/restarted/);
  await until(() => first.received.includes('session/list'));
  await first.end();
  await second.listen();
  await until(() => answers() === 'Hi and more');
  await unanswered;
  assert.deepEqual(second.resumes,[{type:'start'}]);

  chat.conversation.exited = true;
  let restarted = false;
  agents.onRestart(() => {restarted = true;});
  await second.end();
  await third.listen();
  await until(() => restarted);
  assert.deepEqual(third.resumes,[]);
  assert.equal(answers(),'Hi and more');
});

test('a message from the time without a host goes to the next one once',async () => {
  const first = new FakeHost('before','Hi'),second = new FakeHost('after','Hi');
  await first.listen();
  const {chat} = await openWindow();
  await first.end();
  // The bridge has to notice the end.
  await pause(100);
  chat.send('More');
  await second.listen();
  await until(() => second.received.includes('session/prompt'));
  await pause(300);
  assert.deepEqual(second.received,['session/resume','session/prompt']);
  assert.deepEqual([questions(chat),chat.conversation.returned],[['Hello','More'],[]]);
});

// The page reloads while its messages still wait for the agent. Returns what it saved.
async function leavePage(...messages) {
  const chat = openChat(await openAgents(),undefined,{toContent:() => new Promise(() => {})});
  await chat.restore();
  for (const text of messages) chat.send(text);
  return chat.save();
}
async function openNextPage(saved) {
  const chat = openChat(await openAgents(),undefined,saved);
  await chat.restore();
  await pause(300);
  return chat;
}
const countPrompts = host => host.received.filter(method => method === 'session/prompt').length;

test('a message that waited for its agent during a reload goes out from the next page once',async () => {
  const host = await new FakeHost('here','Hi').listen();
  const saved = await leavePage('More');
  assert.equal(countPrompts(host),0);
  const chat = await openNextPage(saved);
  assert.deepEqual([countPrompts(host),questions(chat),chat.save().unsent],[1,['Hello','More'],[]]);
  // The page before this one saved its state just before the message arrived.
  await openNextPage(saved);
  assert.equal(countPrompts(host),1);
});

test('a second reload before the agent is there keeps the message',async () => {
  await new FakeHost('here','Hi').listen();
  const saved = await leavePage('More'),next = openChat(await openAgents(),undefined,saved);
  assert.deepEqual(next.save(),saved);
});

test('a message that the agent did not begin with goes back to the user when the host ends',async () => {
  const first = await new FakeHost('full','Hi').listen(),second = new FakeHost('empty','Hi'),{chat} = await openWindow();
  first.isBusy = true;
  chat.send('More');
  await until(() => first.prompts.length);
  await until(() => !chat.conversation.unsent().length);
  await first.end();
  await second.listen();
  await until(() => chat.conversation.returned.length);
  assert.deepEqual([questions(chat),chat.conversation.returned.map(({value}) => value)],[['Hello'],['More']]);
});

test('the messages of a chat keep their order when one is slow or refused, and other chats do not wait',async () => {
  const host = await new FakeHost('order','Hi').listen(),{agents} = await openWindow();
  const slow = Promise.withResolvers(),refused = Promise.withResolvers();
  host.delay = async ({params}) => ({'Look at':slow.promise,'this one':refused.promise})[params.prompt[0].text];
  const send = (sessionId, text) => agents.request('pi','session/prompt',{sessionId,prompt:[{type:'text',text}]});
  send(SESSION,'Look at');
  const failed = assert.rejects(send(SESSION,'this one'));
  send(SESSION,'and that one');
  send('s2','Elsewhere');
  await until(() => host.prompts.length);
  assert.deepEqual(host.prompts,['s2: Elsewhere']);
  slow.resolve(false);
  await until(() => host.prompts.length > 1);
  assert.deepEqual(host.prompts.slice(1),['s1: Look at']);
  refused.resolve(true);
  await failed;
  await until(() => host.prompts.length > 2);
  assert.deepEqual(host.prompts.slice(2),['s1: and that one']);
});

test('a message goes back to the composer when nobody can tell whether the agent has it',async () => {
  const first = await new FakeHost('old','Hi').listen(),picture = '![Image 1](attachment:0a-1)';
  const saved = await leavePage('More',picture + '\n\nLook',picture);
  await first.end();
  const second = await new FakeHost('new','Hi').listen(),chat = await openNextPage(saved);
  assert.equal(countPrompts(second),0);
  assert.deepEqual(chat.conversation.returned.map(({value}) => value),['More','Look']);
});

test('a chat asks for its conversation again when lines are gone after a long break',async () => {
  const host = await new FakeHost('limited','Hi').listen(),{answers} = await openWindow();
  host.disconnect();
  host.answer = 'Hi and more';
  host.say('a2','lost');
  host.forget();
  host.say('a3','later');
  await until(() => answers() === 'Hi and more');
  assert.equal(host.resumes.length,2);
  // Nothing is missing after the next break.
  host.disconnect();
  await pause(1500);
  assert.equal(host.resumes.length,2);
});

test('a message that waits for the agent stays in the queue when its line is old',async () => {
  const host = await new FakeHost('queue','Hi').listen(),{chat} = await openWindow();
  host.isBusy = true;
  chat.send('Later');
  await until(() => host.received.includes('session/prompt'));
  const saved = chat.save();
  host.forget();
  const next = await openNextPage(saved);
  assert.deepEqual([next.conversation.queue.map(({value}) => value),countPrompts(host)],[['Later'],1]);
});

test('a chat that opens at the time without a host shows its history from the next one and stays asleep',async () => {
  const first = new FakeHost('gone','Hi'),second = new FakeHost('there','Hi');
  await first.listen();
  second.stored = ['Hello'];
  const chat = openChat(await openAgents()),shown = [];
  await pause(300);
  await first.end();
  await pause(100);
  const restored = chat.restore({asleep:true,shown:hasHistory => shown.push(hasHistory)});
  await pause(200);
  await second.listen();
  await restored;
  await pause(300);
  assert.deepEqual([shown,questions(chat),second.resumes],[[true],['Hello'],[]]);
});

test('a new page finds a new extension, and the host looks for it too',async () => {
  const host = await new FakeHost('extended','').listen(),installed = [];
  const {agents,join} = connectPage(() => [...installed]);
  await join();
  assert.deepEqual([agents.extensions(),host.searches],[[],1]);
  installed.push({name:'board',title:'Board',scripts:[],folder});
  await join();
  assert.deepEqual([agents.extensions(),host.searches],[[{name:'board',title:'Board',scripts:[]}],2]);
});

test('the window learns which chats the agents of each machine started',async () => {
  const here = new FakeHost('helpers','Hi'),far = await new FakeHost('old','Hi').listen('far'),known = {agent:'pi',session:'h1',owner:{agent:'pi',session:SESSION}};
  here.helpers = [known];
  await here.listen();
  const {agents} = await openWindow(),seen = [];
  agents.watchHelpers((helpers,machine) => seen.push([machine,helpers.map(({session}) => session)]));
  assert.deepEqual(seen,[[undefined,['h1']]]);
  here.startHelper({agent:'pi',session:'h2',owner:known.owner});
  await until(() => seen.length > 1);
  assert.deepEqual(seen[1],[undefined,['h1','h2']]);
  await agents.giveBack('h2');
  assert.deepEqual(here.givenBack,['/helpers/h2/give-back']);
  // An agent closed one.
  const gone = [];
  agents.watchHelpers((helpers,machine,closed) => gone.push(closed.map(({session}) => session)));
  here.closeHelper({agent:'pi',session:'h2'});
  await until(() => gone.length > 1);
  assert.deepEqual([seen[2],gone],[[undefined,['h1']],[[],['h2']]]);
  // The next one closes while the window asks for the lists, and it is never in both.
  here.startHelper({agent:'pi',session:'h3',owner:known.owner});
  await until(() => seen.at(-1)[1].includes('h3'));
  const both = [];
  agents.watchHelpers((helpers,machine,closed) => both.push(...helpers.filter(({session}) => closed.some(chat => chat.session === session))));
  here.closesNext = {agent:'pi',session:'h3'};
  here.startHelper({agent:'pi',session:'h4',owner:known.owner});
  await until(() => gone.at(-1).includes('h3'));
  assert.deepEqual([seen.at(-1)[1],both],[['h1','h4'],[]]);
  // An agent that the window does not know yet has a chat. The window knows the agent before it opens the chat.
  const knew = [];
  agents.watchHelpers(helpers => { if (helpers.some(({agent}) => agent === 'goose')) knew.push(agents.agents().some(({id}) => id === 'goose')); });
  here.added = [{id:'goose',name:'Goose'}];
  here.startHelper({agent:'goose',session:'h5',owner:known.owner});
  await until(() => knew.length);
  assert.deepEqual(knew,[true]);
  // A host from before the helpers still works.
  const {answers} = await openWindow('far');
  assert.equal(answers(),far.answer);
});

test('the window learns which agents finished their task, and an older host tells nothing',async () => {
  const here = new FakeHost('done','Hi'),chat = {agent:'pi',session:SESSION,time:'2027-01-01T10:00:00.000Z'},seen = [];
  here.done = [];
  await here.listen();
  await new FakeHost('before done','Hi').listen('far');
  const {agents} = await openWindow();
  agents.watchDone((...told) => seen.push(told));
  here.finish(chat);
  await until(() => seen.length > 1);
  here.finish();
  await until(() => seen.length > 2);
  assert.deepEqual(seen,[[[],undefined],[[chat],undefined],[[],undefined]]);
  await agents.on('far').opened;
  assert.equal(agents.on('far').done(),undefined);
});

test('the window asks for the shared list, and learns when it changed or can have changed',async () => {
  const here = new FakeHost('list','Hi');
  await here.listen();
  const {agents} = await openWindow(),host = agents.on();
  const get = {method:'GET',path:'/list?after=0'},change = {method:'POST',path:'/list/changes',body:{id:'one'}};
  assert.equal((await host.list(get)).status,404,'an older host has no list, and that is no failure');
  here.list = request => request.method === 'GET' ? {status:200,body:{rows:[]}} : {status:409,body:request.body};
  assert.deepEqual(await host.list(get),{status:200,body:{rows:[]}});
  assert.equal((await host.list(change)).status,409);
  let told = 0;
  const forget = host.watchList(() => told++);
  here.changeList();
  await until(() => told === 1);
  here.disconnect();
  await until(() => told === 2);
  forget();
  here.changeList();
  await pause(100);
  assert.equal(told,2);
});
test('a change of the shared list while the window reads the past of the next host is not lost',async () => {
  const first = await new FakeHost('list one','Hi').listen(),{agents} = await openWindow(),host = agents.on();
  await host.list({method:'GET',path:'/list?after=0'});
  await first.end();
  const next = new FakeHost('list two','Hi'),past = Promise.withResolvers();
  next.pastEnds = past.promise;
  let told = 0,atChange;
  await next.listen();
  host.watchList(() => told++);
  await until(() => next.isRead);
  await pause(200);
  next.changeList();
  await pause(200);
  atChange = told;
  past.resolve();
  await until(() => told > atChange);
});

test('the next host learns the extensions and their version again',async () => {
  const first = await new FakeHost('inbox','Hi').listen(),{agents} = await openWindow(),extensions = [{name:'notes'}];
  agents.bring(extensions);
  await until(() => first.brought.length);
  await first.end();
  const next = await new FakeHost('inbox again','Hi').listen();
  await until(() => next.brought.length);
  assert.deepEqual(next.brought,[{version:'7',extensions}]);
});

test('a host that cannot download gets no extension with a package',async () => {
  const old = await new FakeHost('inbox','Hi').listen(),{agents} = await openWindow(),notes = {name:'notes'},paint = {name:'paint',packages:{studio:{url:'https://example.com/studio.tar.gz'}}};
  agents.bring([notes,paint]);
  await until(() => old.brought.length);
  assert.deepEqual(old.brought[0].extensions,[notes]);
  await old.end();
  const next = new FakeHost('inbox again','Hi');
  next.extensions = [];
  await next.listen();
  await until(() => next.brought.length);
  assert.deepEqual(next.brought[0].extensions,[notes,paint]);
});

test('a server of an extension waits for the package and hears why it does not come',async () => {
  const host = new FakeHost('inbox','Hi'),show = studio => {host.extensions = [{name:'creative-studio',packages:{studio}}]};
  show({folder:null,problem:null});
  await host.listen();
  const {agents} = await openWindow();
  let address;
  const opened = agents.openServer('creative-studio','assets',[],'window').then(given => {address = given});
  await pause(300);
  assert.equal(address,undefined,'the server started without the package');
  show({folder,problem:null});
  await opened;
  assert.match(address,/^http:\/\/localhost:\d+/);
  show({folder:null,problem:'The download failed'});
  await assert.rejects(agents.openServer('creative-studio','viewer',[folder],'window'),/The download failed/);
});

test('the host of each machine learns the extensions of Circus and finds the blocks of its chats',async () => {
  const here = await new FakeHost('inbox','Hi').listen(),far = await new FakeHost('far inbox','Hi').listen('far');
  const agents = await openAgents(),extensions = [{name:'notes',instructions:['Write notes']}],heard = [];
  agents.watchSessions(place => heard.push(place));
  agents.bring(extensions);
  await agents.on('far').opened;
  await until(() => here.brought.length && far.brought.length);
  const expected = {version:'7',extensions};
  assert.deepEqual([here.brought,far.brought],[[expected],[expected]]);

  const place = {agent:'pi',session:SESSION},messages = [{from_user:false,id:'a1',text:'notes'}];
  assert.deepEqual(await agents.on('far').blocks('notes',[place]),[{...place,messages}]);
  // No chat follows this session.
  far.say('a2','News');
  await until(() => heard.length);
  const [{message,...from}] = heard;
  assert.equal(heard.length,1);
  assert.deepEqual(from,{...place,machine:'far'});
  assert.equal(message.params.update.content[0].text,'News');
});

test('only a machine with a chat gets the saved instructions and learns when the user clears them',async () => {
  const here = await new FakeHost('local','Hi').listen(),far = await new FakeHost('remote','Hi').listen('far');
  here.settings.instructions = 'Use the guide.';
  far.settings.instructions = 'Local rules';
  const agents = await openAgents(),extensions = [{name:'notes',instructions:['Write notes']}];
  agents.bring(extensions);
  const remote = agents.on('far');
  await remote.opened;
  await until(() => here.brought.length && far.brought.length);
  assert.deepEqual(far.brought[0].extensions,extensions);
  await remote.request('pi','session/resume',{sessionId:SESSION});
  const shared = text => [{name:'circus-shared-instructions',instructions:[text]},...extensions];
  assert.deepEqual(far.brought.at(-1).extensions,shared('Use the guide.'));
  await assert.rejects(agents.changeSettings({instructions:'An unsaved draft'}));
  here.instruct('');
  await until(() => far.brought.length >= 3);
  assert.deepEqual(far.brought.map(item => item.extensions),[extensions,shared('Use the guide.'),shared('')]);
  assert.equal(far.settings.instructions,'Local rules');
  assert.deepEqual(here.brought,[{version:'7',extensions}]);
  here.settings.instructions = 'Changed in another app';
  await agents.changeSettings({...agents.settings(),provider_limits:false,instructions:'An old copy'});
  assert.equal(here.settings.instructions,'Changed in another app');
  assert.equal(agents.settings().instructions,here.settings.instructions);
});

test('a chat on another machine begins with the instructions of its project, and each change follows it',async () => {
  const here = await new FakeHost('local','Hi').listen(),far = await new FakeHost('remote','Hi').listen('far');
  const wanted = [];
  let text = 'Water the roses';
  here.share = ({machine,projects}) => {
    wanted.push([machine,projects]);
    return {projects:{garden:{text}}};
  };
  far.projects = [];
  const agents = await openAgents(),remote = agents.on('far'),settled = () => until(() => wanted.length === asked);
  let asked = 0;
  await remote.opened;
  here.changeList();
  await new Promise(resolve => setTimeout(resolve,50));
  assert.deepEqual([wanted,far.projects],[[],[]],'a machine without a chat gets nothing');

  let atStart;
  far.delay = ({method}) => {
    if (method === 'session/new') atStart = far.projects.length;
  };
  remote.request('pi','session/new',{cwd:'/app',mcpServers:[],_meta:{'app.circus/project':'garden'}}).catch(() => {});
  await until(() => far.received.includes('session/new'));
  assert.deepEqual([atStart,wanted,far.projects],[1,[['far',['garden']]],[{projects:{garden:{text}}}]]);

  // The same again does not go to the machine.
  here.changeList();
  asked = 2;
  await settled();
  text = 'Water the tulips';
  here.instruct('');
  await until(() => far.projects.length > 1);
  assert.deepEqual(far.projects.slice(1),[{projects:{garden:{text}}}]);

  // The user saves and sends at once: the message does not overtake the change, also when the note of it is late.
  text = 'Water the herbs';
  let atMessage;
  far.delay = ({method}) => {
    if (method === 'session/prompt') atMessage = far.projects.at(-1);
  };
  remote.request('pi','session/prompt',{sessionId:SESSION,prompt:[{type:'text',text:'Hi'}]}).catch(() => {});
  await until(() => far.received.includes('session/prompt'));
  assert.deepEqual(atMessage,{projects:{garden:{text}}});
});

test('a chat starts on a machine whose Circus Core takes no instructions of projects',async () => {
  const here = await new FakeHost('local','Hi').listen(),far = await new FakeHost('remote','Hi').listen('far');
  const agents = await openAgents(),remote = agents.on('far');
  await remote.opened;
  await remote.request('pi','session/resume',{sessionId:SESSION});
  here.share = () => ({projects:{}});
  await remote.request('pi','session/resume',{sessionId:SESSION});
  assert.deepEqual(far.received,['session/resume','session/resume']);
});

test('an extension stores data on the machine of the chat',async () => {
  await new FakeHost('inbox','Hi').listen();
  const far = await new FakeHost('far inbox','Hi').listen('far'),agents = await openAgents(),store = data => agents.on('far').addEntry('pi',SESSION,'mark',data);
  await agents.on('far').opened;
  await assert.rejects(store({at:1}),/too old/);
  far.entries = [];
  await store({at:2});
  assert.deepEqual(far.entries,[{agent:'pi',session:SESSION,type:'mark',data:{at:2}}]);
  // The search for blocks brings them too.
  const entriesOf = async () => (await agents.on('far').blocks('notes',[{agent:'pi',session:SESSION}],'mark'))[0].entries;
  assert.deepEqual(await entriesOf(),[{customType:'mark',data:{at:2}}]);
  far.entries = undefined;
  assert.deepEqual(await entriesOf(),[],'an older host has none');
});

test('the window reads what a terminal printed from the machine of its chat',async () => {
  await new FakeHost('here','Here').listen();
  const far = await new FakeHost('far','There').listen('far'),{agents} = await openWindow('far');
  far.outputs['pc/t1'] = 'tick 1\ntick 2\n';
  assert.equal(await agents.on('far').output('pc/t1'),'tick 1\ntick 2\n');
  await assert.rejects(agents.on('far').output('pc/t2'),/gone/);
});

test('the user starts and ends a terminal on the machine of the chat, and the next host still has it',async () => {
  await new FakeHost('here','Here').listen();
  const far = new FakeHost('there','There');
  far.shells = [];
  await far.listen('far');
  const {agents} = await openWindow('far'),link = agents.on('far'),list = () => agents.shellsOn('far').map(({id,chat}) => [id,chat]);
  await link.startShell('t1','chat-1','~/dev/app');
  assert.deepEqual([list(),agents.shellsOn('')],[[['t1','chat-1']],[]]);
  await assert.rejects(link.startShell('t2','chat-1','/gone'),/no folder \/gone/);
  await assert.rejects(agents.on().startShell('t3','chat-1','~'),/needs a newer Circus Core/);

  await far.end();
  const next = new FakeHost('next','There');
  // Right after its start it does not know them, and the window keeps what it shows.
  next.shells = null;
  await next.listen('far');
  await until(() => next.searches);
  assert.deepEqual(list(),[['t1','chat-1']]);
  next.tellShells([{id:'t1',chat:'chat-1'},{id:'t4',chat:'chat-2'}]);
  await until(() => list().length === 2);
  await link.endShell('t1');
  await link.endShell('gone');
  assert.deepEqual(list(),[['t4','chat-2']]);
});

test('a window hears what a program in a terminal tells from now on, on each machine',async () => {
  const here = new FakeHost('here','Here'),far = new FakeHost('there','There'),notice = body => ({id:'t1',chat:'chat-1',title:null,body});
  for (const host of [here,far]) host.notify(notice('old'));
  await here.listen();
  await far.listen('far');
  const {agents} = await openWindow('far'),heard = [];
  agents.watchShellNotices(({id,chat,body}) => heard.push([id,chat,body]));
  await Promise.all([agents.learned,agents.on('far').learned]);
  here.notify(notice('here'));
  await until(() => heard.length === 1);
  far.notify(notice('there'));
  await until(() => heard.length === 2);
  assert.deepEqual(heard,[['t1','chat-1','here'],['t1','chat-1','there']]);
});

test('a new search from the same field takes the place of the one before',async () => {
  const host = await new FakeHost('here','Hi').listen(),agents = await openAgents(),link = agents.on(),started = [];
  await link.opened;
  let gone = 0;
  host.search = ({words:[word]},response) => {
    started.push(word);
    response.on('close',() => {if (!response.writableEnded) gone++});
    if (word !== 'slow') response.end(JSON.stringify([{word}]));
  };
  const ask = (field, word) => link.search({field,words:[word],messages:true,steps:false,limit:1,sessions:[]});
  const other = ask('chat','slow'),first = ask('chats','slow').then(() => 'answered',error => error.message);
  other.catch(() => {});
  await until(() => started.length === 2);
  assert.deepEqual(await ask('chats','next'),[{word:'next'}]);
  assert.notEqual(await first,'answered');
  await until(() => gone);
  assert.equal(gone,1,'the search of the other field goes on');
  // The connection lives after the end of a search.
  assert.deepEqual(await ask('chats','last'),[{word:'last'}]);
});

test('a host from before the search tells that it is too old',async () => {
  await new FakeHost('here','Hi').listen();
  const agents = await openAgents(),link = agents.on();
  await link.opened;
  await assert.rejects(link.search({field:'chats',words:['a'],messages:true,steps:false,limit:1,sessions:[]}),/too old for this search/);
});

test('a chat goes on after a break in the connection to the same host',async () => {
  const host = await new FakeHost('kept','Hi').listen(),{agents,answers} = await openWindow();
  let restarts = 0;
  agents.onRestart(() => {restarts++;});
  host.disconnect();
  host.say('a2',' and more');
  await until(() => answers() === 'Hi and more');
  assert.deepEqual([host.resumes.length,restarts],[1,0]);
});

test('a chat on another machine talks with the host there',async () => {
  const here = await new FakeHost('here','Here').listen(),far = await new FakeHost('there','There').listen('far');
  const {agents,answers} = await openWindow('far');
  assert.equal(answers(),'There');
  assert.deepEqual([here.received,far.received],[[],['session/resume']]);
  assert.equal(agents.on('far').home(),'/home/user');
  await until(() => agents.machines().length);
  assert.deepEqual(agents.machines(),[{name:'far'},{name:'old',problem:'Its Circus Core is too old. Run: circus machine update old'},{name:'new'}]);
});

test('a machine that did not answer can answer the next time',async () => {
  await new FakeHost('home','').listen();
  const agents = await openAgents();
  await assert.rejects(agents.on('new').opened,/No host on new/);
  await new FakeHost('late','').listen('new');
  await agents.on('new').opened;
  assert.equal(agents.on('new').agents()[0].name,'Pi');
});
