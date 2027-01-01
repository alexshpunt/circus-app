// `circus questions` with a stand-in of Circus Core. It runs the files that the page brings to the core.
import assert from 'node:assert/strict';
import {mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {after,test} from 'node:test';
import {pathToFileURL} from 'node:url';
import {bundleBuiltIn} from '../src/extensions/bundle.mjs';

const root = await mkdtemp(join(tmpdir(),'questions-'));
after(() => rm(root,{recursive:true}));
const {files} = bundleBuiltIn(file => readFileSync(new URL('../src/' + file,import.meta.url),'utf8')).find(({name}) => name === 'questions');
for (const [name,text] of Object.entries(files)) {
  await mkdir(dirname(join(root,name)),{recursive:true});
  await writeFile(join(root,name),text);
}
const {default:startQuestions} = await import(pathToFileURL(join(root,'core.ts')).href);

const block = (lines, info = '') => ['```question' + info,lines,'```'].join('\n'),chat = {agent:'pi',session:'one'};
const MESSAGES = [
  {from_user:false,id:'a1',text:block('Which lamp?\n- Round\n- Square') + '\n' + block('Name?',' background'),time:'t1'},
  {from_user:true,id:'u1',text:'Look at the door first',time:'t2'},
  {from_user:false,id:'a2',text:block('Which door?'),time:'t3'},
  {from_user:true,id:'u2',text:'**Which door?** The left one',time:'t4'},
  {from_user:false,id:'a3',text:block('Paint it?'),time:'t5'}
];

/** Returns run(name, args) and the entries that the chat keeps. own: the chat of the caller. */
function start({own = chat} = {}) {
  const commands = new Map(),entries = [];
  startQuestions({
    addCommand:(usage,command) => commands.set(usage.replace(/ [<[].*/,''),command),
    ownChat:async () => own,
    async host(method,path,body) {
      if (path === '/blocks') return [{...chat,messages:MESSAGES}];
      if (method === 'POST') return entries.push(body);
      assert.equal(path,'/entries?agent=pi&session=one&type=question-dismissal');
      return entries;
    }
  });
  return {entries,run:(name, args = {}) => commands.get('questions ' + name).run(args,{folder:root,caller:'test'})};
}
const open = async run => (await run('ls')).json.questions.map(({id,state}) => [id,state]);

test('an agent lists its open questions, and all of them with their ends',async () => {
  const {run} = start();
  assert.equal((await run('ls')).text,'a1#0  Which lamp? (the user wrote something else)\na1#1  Name? (in the background)\na3#0  Paint it?');
  await run('dismiss',{id:['a1#0'],reason:'The lamp is gone'});
  const {text,json} = await run('ls',{all:true});
  assert.equal(text,'a1#0  Which lamp? (dismissed: The lamp is gone)\na1#1  Name? (in the background)\na2#0  Which door? (answered: The left one)\na3#0  Paint it?');
  assert.deepEqual(json.questions[0],{id:'a1#0',question:'Which lamp?',state:'dismissed',asked:'t1',urgent:undefined,options:['Round','Square'],reason:'The lamp is gone'});
});

test('an agent dismisses several questions, and a second time changes nothing',async () => {
  const {run,entries} = start();
  const {text,json} = await run('dismiss',{id:['a1#0','a1#1','a1#0']});
  assert.equal(text,'Dismissed: Which lamp?\nDismissed: Name?\nStill open: 1');
  assert.deepEqual([json.dismissed.map(({id}) => id),json.open],[['a1#0','a1#1'],1]);
  assert.deepEqual(entries,['a1#0','a1#1'].map(question => ({...chat,type:'question-dismissal',data:{question}})));
  assert.deepEqual(await open(run),[['a3#0','waits']]);
  assert.deepEqual((await run('dismiss',{id:['a1#0']})).json,{dismissed:[],open:1});
  assert.equal(entries.length,2);
  // The user took it back.
  entries.push({data:{question:'a1#0',isOpen:true}});
  assert.deepEqual(await open(run),[['a1#0','passed'],['a3#0','waits']]);
});

test('one wrong ID closes nothing',async () => {
  const {run,entries} = start();
  await assert.rejects(run('dismiss',{id:['a1#0','a9#0']}),{kind:'not_found',message:/a9#0/,hint:/Nothing was dismissed/});
  await assert.rejects(run('dismiss',{id:['a1#0','a2#0']}),{kind:'invalid_params',message:/answered a2#0 already: The left one/});
  assert.deepEqual(entries,[]);
  await assert.rejects(start({own:null}).run('ls'),{kind:'not_found'});
});
