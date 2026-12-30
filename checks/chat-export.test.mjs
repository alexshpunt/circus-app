// The whole chat as Markdown. Run: node --test checks/chat-export.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { load } from './load-modules.mjs';

const {partsOf,markdownOf,jsonOf,readAll,fileNameOf} = load('chat-export');
const createConversation = load('real/conversation');
const source = name => readFileSync(new URL(`../src/steps/${name}.js`,import.meta.url),'utf8');
const describe = new Function(`${source('describe')}\nconst editDiff=()=>({rows:[],added:1,removed:1});return describeStep`)();

const TURNS = 30,PART = 10;
const text = text => [{type:'text',text}];
const timeOf = (turn, second) => new Date(2026,0,5,9,turn,second).toISOString();
const turnOf = turn => [
  {sessionUpdate:'user_message',messageId:`u${turn}`,content:text(`Question ${turn}`)},
  {sessionUpdate:'tool_call_update',toolCallId:`t${turn}`,title:'read',kind:'read',status:'completed',rawInput:{path:`file-${turn}.txt`}},
  {sessionUpdate:'tool_call_update',toolCallId:`r${turn}`,title:'bash',kind:'execute',status:turn === 3 ? 'failed' : 'completed',rawInput:{command:`echo ${turn}\necho \`date\``}},
  {sessionUpdate:'agent_message',messageId:`a${turn}`,content:text(`Answer ${turn}`)}
].map((update,second) => ({...update,_meta:{'app.circus/time':timeOf(turn,second)}}));
/** The part of the history before a message. It can begin in the middle of an answer. */
function partBefore(end) {
  const all = Array.from({length:TURNS},(_,turn) => turnOf(turn)).flat(),start = Math.max(0,end - PART);
  return {updates:all.slice(start,end),before:start || null};
}
const partsIn = turns => partsOf({turns,wordsOf:({user}) => user,describe,timeOf:(turn, {at}) => at,senderOf:({name,address}) => name || address});
const write = turns => markdownOf({title:'Lamps',parts:partsIn(turns),agent:'Pi'});

test('a long chat is there from its first message, each thing once and in order',async () => {
  const conversation = createConversation({folder:'/work'});
  conversation.takePage(partBefore(TURNS * 4));
  assert.ok(conversation.turns.length < TURNS);
  const turns = await readAll({shown:conversation.turns,before:conversation.before,async readOlder(before) {
    const page = partBefore(before);
    return {turns:conversation.turnsOf(page),before:page.before ?? undefined};
  }});
  const whole = write(turns);
  const wanted = Array.from({length:TURNS},(_,n) => [`## You · 2026-01-05 09:${String(n).padStart(2,'0')}`,`Question ${n}`,'## Pi',
    `- Read \`file-${n}.txt\`\n- Ran \`\` echo ${n} echo \`date\` \`\`${n === 3 ? ' · failed' : ''}`,`Answer ${n}`]).flat();
  assert.equal(whole,['# Lamps',...wanted].join('\n\n') + '\n');
  assert.ok(conversation.turns.length < TURNS,'the chat shows no more than before');
});

test('a part of the history that does not come fails the export',async () => {
  await assert.rejects(readAll({shown:[],before:5,readOlder:async () => {throw new Error('gone')}}),/gone/);
});

test('messages of other agents, attachments and the end of the work stand in the text',() => {
  const whole = write([{user:'See ![Plan](attachment:12)',tools:[],responses:[{at:3,text:'Yes.'}],messages:[{at:2,name:'reviewer',address:'t7',word:'finished',text:'All good.'}],notice:'Stopped.'}]);
  assert.equal(whole,'# Lamps\n\n## You\n\nSee *Plan*\n\n## Message from reviewer (t7)\n\nfinished\n\nAll good.\n\n## Pi\n\nYes.\n\n*Stopped.*\n');
});

test('a message of an agent without a name has its address',() => {
  assert.match(write([{user:'Go',tools:[],messages:[{at:1,address:'t7',word:'finished',text:''}]}]),/\n## Message from t7\n/);
});

test('the headings of a message stand below the name of its writer, and code stays',() => {
  const answer = '# Result\n\n```sh\n# a comment\n```\n\n## Checks\n\n#5 is open';
  assert.ok(write([{user:'### Small\n\ntext',tools:[],responses:[{at:1,text:answer}]}])
    .endsWith('## You\n\n### Small\n\ntext\n\n## Pi\n\n### Result\n\n```sh\n# a comment\n```\n\n#### Checks\n\n#5 is open\n'));
});

test('a failure at the end of the chat stands in the text',() => {
  const ending = fault => write([{user:'Count',tools:[],...fault}]);
  assert.match(ending({fault:'model',reason:'The model refused'}),/\n\*The model refused\*\n$/);
  assert.match(ending({fault:'exit'}),/\n\*The agent exited unexpectedly\*\n$/);
});

test('a notice is a line with its count',() => {
  const notices = [{at:1,severity:'warning',title:'Disk is full',text:'',count:3},{at:2,severity:'warning',title:'',text:'529 {"error":{"type":"overloaded_error","message":"Overloaded"}}',count:1,retry:{attempt:2,limit:3,state:'failed'}}];
  assert.match(write([{user:'Count',tools:[],notices}]),/\n- Warning ×3 · `Disk is full`\n- Stopped trying · `The model is overloaded` · 2 tries\n$/);
});

test('the name of the chat becomes a name for Windows',() => {
  assert.equal(fileNameOf('Fix a/b: "why?"'),'Fix a b why');
  assert.equal(fileNameOf('???'),'Chat');
});

test('one message or answer stands without a title and a name',() => {
  assert.equal(markdownOf({title:'Lamps',agent:'Pi',isOne:true,parts:[{type:'answer',text:'# Done\n\nAll *good*.\n'}]}),'# Done\n\nAll *good*.\n');
});

test('JSON has the parts with their times and the whole target of a step',() => {
  const command = 'echo ' + 'long '.repeat(80) + 'end',at = Date.UTC(2026,0,5,9);
  const {title,agent,parts} = JSON.parse(jsonOf({title:'Lamps',agent:'Pi',parts:partsIn([{user:'See ![Plan](attachment:12)',t:'09:00:00',at,
    tools:[{name:'bash',cmd:command,args:{command},at:at + 1000,fail:true}],responses:[{at:at + 2000,text:'Yes.'}]}])}));
  assert.deepEqual([title,agent],['Lamps','Pi']);
  assert.deepEqual(parts[0],{type:'message',from:'user',at:'2026-01-05T09:00:00.000Z',text:'See *Plan*'});
  assert.equal(parts[1].type,'step');
  assert.ok(parts[1].target.endsWith('end'),parts[1].target);
  assert.deepEqual(parts[2],{type:'answer',text:'Yes.',at:'2026-01-05T09:00:02.000Z'});
});
