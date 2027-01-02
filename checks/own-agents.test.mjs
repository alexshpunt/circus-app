// The agents that the user adds: the command in one line, and the answers of Circus Core.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const {wordsOf,lineOf,nameFrom,idFrom,variablesOf} = require('../src/own-agents/command.js');
const createOwnAgents = require('../src/own-agents/client.js');

test('a command keeps its words',() => {
  const line = 'node "C:\\My agents\\team.mjs" --note \'say "hi"\' ""';
  const words = ['node','C:\\My agents\\team.mjs','--note','say "hi"',''];
  assert.deepEqual(wordsOf(line),words);
  assert.equal(lineOf(words),line);
  assert.deepEqual(wordsOf('  goose   acp '),['goose','acp']);
  assert.deepEqual(wordsOf(''),[]);
});
test('the name comes from the program',() => {
  const name = line => nameFrom(wordsOf(line));
  assert.equal(name('/opt/my-agent/bin/my-agent.js acp'),'My agent');
  assert.equal(name('npx -y @team/review@latest --acp'),'Review');
  assert.equal(name('C:\\tools\\goose.exe acp'),'Goose');
  assert.equal(name('npx'),'');
  assert.equal(idFrom('My agent (new)'),'my-agent-new');
  assert.equal(idFrom('Агент'),'');
});
test('variables are NAME=value',() => {
  assert.deepEqual(variablesOf('API_KEY = a=b\n\nMODE=fast'),{API_KEY:'a=b',MODE:'fast'});
  assert.equal(variablesOf('no value'),undefined);
});

/** core: answers by "METHOD /path". A function makes the answer. */
const start = core => {
  const asked = [],agents = createOwnAgents({async ask(request) {
    asked.push(request);
    const answer = core[`${request.method} ${request.path}`];
    return typeof answer === 'function' ? answer() : {status:200,body:{},...answer};
  }});
  return {agents,asked};
};
const GOOSE = {id:'goose',name:'Goose',command:['/a/goose','acp'],env:{},version:'1.0'};

test('an installed agent shows a newer version, and a program of the user does not',async () => {
  const offers = [{id:'goose',version:'2.0',way:{kind:'npm'}},{id:'cline',version:'3.0',way:{kind:'npm'}}];
  const {agents} = start({'GET /registered':{body:{agents:[GOOSE,{id:'cline',name:'Cline',command:['cline'],env:{}}],problems:[]}},'GET /registry':{body:offers}});
  await agents.read();
  await agents.readOffers();
  assert.deepEqual(agents.agents().map(({update}) => update),['2.0',undefined]);
  assert.deepEqual(agents.offers().list.map(({isThere}) => isThere),[true,true]);
});
test('an older core has no list, and a failure keeps the one before',async () => {
  const core = {'GET /registered':{status:404}},{agents} = start(core);
  await agents.read();
  assert.equal(agents.state(),'old');
  core['GET /registered'] = {body:{agents:[GOOSE],problems:[]}};
  await agents.read();
  core['GET /registered'] = {status:500,body:{error:'no disk'}};
  await agents.read();
  assert.deepEqual([agents.state(),agents.agents().length],['here',1]);
});
test('a failed installation tells its reason, and a second press starts none beside it',async () => {
  let finish;
  const {agents,asked} = start({'GET /registered':{body:{agents:[],problems:[]}},'GET /registry':{body:[{id:'goose',version:'1.0'}]},
    'POST /registry/goose':() => new Promise(resolve => { finish = resolve; })});
  await agents.readOffers();
  const first = agents.add('goose');
  await agents.add('goose');
  assert.equal(asked.filter(({method}) => method === 'POST').length,1);
  assert.equal(agents.offers().list[0].work.step,'adding');
  finish({status:400,body:{error:'no network'}});
  await first;
  assert.deepEqual(agents.offers().list[0].work,{step:'failed',was:'adding',reason:'no network'});
});
test('a command that is no agent is refused with the reason of the core',async () => {
  const {agents} = start({'PUT /registered/cat':{status:400,body:{error:'cat ended'}}});
  await assert.rejects(agents.save('cat',{name:'Cat',command:['cat'],env:{}}),{message:'cat ended'});
});
test('the maker of an offered agent has no address and no account with a number',async () => {
  const vendors = {'Augment Code <support@example.com>':'Augment Code','enquiries@example.com':'','tao12345666333':'','Google LLC':'Google LLC','Studio 54':'Studio 54'};
  const {agents} = start({'GET /registry':{body:[...Object.keys(vendors),null].map((vendor,at) => ({id:`agent-${at}`,name:'Agent',vendor}))}});
  await agents.readOffers();
  assert.deepEqual(agents.offers().list.map(({vendor}) => vendor),[...Object.values(vendors),'']);
});
