// What the steps of the chat take from the tool calls of ACP. Run: node --test checks/real-steps.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load-modules.mjs';

const createConversation = load('real/conversation');
const splitParts = load('work-group/parts');
const PARENT = 'app.circus/parentToolCallId',LINE = 'app.circus/workLine';
const said = text => [{type:'content',content:{type:'text',text}}];

function chat() {
  const conversation = createConversation({folder:'/work/app'});
  let time = Date.parse('2026-01-01T10:00:00Z');
  const call = fields => conversation.take({time:new Date(time += 1000).toISOString(),direction:'from_agent',
    message:{method:'session/update',params:{update:{sessionUpdate:'tool_call_update',...fields}}}});
  return {call,conversation,steps:() => conversation.turns.flatMap(({tools}) => tools)};
}
/** The only action of one finished call. */
function actionOf(fields) {
  const {call,steps} = chat();
  call({toolCallId:'c1',status:'completed',content:[],...fields});
  return steps()[0].actions[0];
}

const script = {toolCallId:'s',name:'mcp__builtin_codemode__codemode',title:'mcp__builtin_codemode__codemode',kind:'other'};
const inside = (number, fields) => ({toolCallId:`s/${number}`,status:'completed',content:[],_meta:{[PARENT]:'s','app.circus/durationMs':12},...fields});

test('the calls of a script are actions of its step',() => {
  const {call,steps,conversation} = chat();
  call({...script,status:'in_progress',rawInput:{code:'await go()'}});
  call(inside(1,{name:'read',kind:'read',rawInput:{path:'/work/app/a.js'}}));
  call(inside(2,{name:'bash',kind:'execute',status:'failed',rawInput:{command:'npm test'},rawOutput:{output:'1 failed',exitCode:2}}));
  call({toolCallId:'s',status:'completed',content:said('Script completed\nWall time 0.4 seconds\nOutput:\n\ndone')});

  assert.equal(steps().length,1);
  const [step] = steps();
  assert.deepEqual([step.name,step.source,step.result,step.fail],['codemode','await go()','done',undefined]);
  assert.deepEqual(step.actions.map(({kind,path,command,exit,ms}) => [kind,path ?? command,exit,ms]),[['read','a.js',undefined,12],['run','npm test',2,12]]);
  assert.equal(conversation.turnOf('s/2'),conversation.turns[0]);
});

test('each agent names the tool for scripts in its own way',() => {
  for (const fields of [{name:'mcp__axi__codemode',rawInput:{code:'await go()'}},{name:'axi_codemode',rawInput:{code:'await go()'}},
    {title:'axi: codemode',rawInput:{server:'axi',tool:'codemode',arguments:{code:'await go()'}}}]) {
    const {call,steps} = chat();
    call({toolCallId:'s',kind:'other',status:'in_progress',...fields});
    const [{name,source,input,actions}] = steps();
    assert.deepEqual([name,source,input,actions],['codemode','await go()','await go()',[]]);
  }
});

test('an edit in a script is one action, also when it opens the file first',() => {
  const {call,steps} = chat();
  call({...script,status:'in_progress',rawInput:{code:'await go()'}});
  call(inside(1,{name:'edit',kind:'edit',rawInput:{path:'a.js',open:['a.js']}}));
  call(inside(2,{name:'edit',kind:'edit',rawInput:{path:'a.js'},rawOutput:{results:[{path:'/work/app/a.js',before:'a\n',after:'b\n'}]}}));
  call(inside(3,{name:'edit',kind:'edit',status:'failed',rawInput:{path:'b.js',open:['b.js']}}));
  assert.deepEqual(steps()[0].actions.map(({path}) => path),['a.js','b.js']);
});

test('a call without its script stands alone',() => {
  const {call,steps} = chat();
  call(inside(7,{name:'read',kind:'read',rawInput:{path:'/work/app/a.js'}}));
  assert.equal(steps()[0].actions[0].path,'a.js');
});

test('a script that the user stopped shows which call did not end',() => {
  const {call,steps} = chat();
  call({...script,status:'in_progress',rawInput:{code:'await go()'}});
  call(inside(1,{name:'bash',kind:'execute',status:'cancelled',rawInput:{command:'sleep 9'}}));
  assert.ok(steps()[0].actions[0].error);
});

test('a part of the work can begin and end inside of a script',() => {
  const {call,steps} = chat();
  call({...script,status:'completed',rawInput:{code:'await go()'}});
  call(inside(1,{name:'read',kind:'read',rawInput:{path:'a.js'}}));
  call({toolCallId:'c2',name:'bash',kind:'execute',status:'completed'});
  const [first,second] = steps();
  first.part = {line:'Read a file',last:'s/1'};
  assert.deepEqual(splitParts(['0','1'],id => steps()[id],false),[{line:'Read a file',ids:['0']},{id:'1'}]);
  call({toolCallId:'s/1',_meta:{[PARENT]:'s',[LINE]:'Read a file'}});
  assert.equal(first.line,'Read a file');
  assert.equal(second.line,undefined);
});

test('an edit shows its change from the texts before and after',() => {
  const lines = Array.from({length:40},(_,at) => `line ${at + 1}`),text = lines.join('\n') + '\n';
  const {path,parts} = actionOf({name:'edit',kind:'edit',rawInput:{path:'a.js'},rawOutput:{results:[
    {path:'/work/app/a.js',before:text,after:text.replace('line 20\n','new 20\n')}]}});
  assert.equal(path,'a.js');
  assert.deepEqual(parts,[{oldLine:17,line:17,
    before:'line 17\nline 18\nline 19\nline 20\nline 21\nline 22\nline 23\n',
    after:'line 17\nline 18\nline 19\nnew 20\nline 21\nline 22\nline 23\n'}]);
});

test('an edit shows its change from rows for a terminal, with the old text of the arguments',() => {
  const rows = [{kind:'context',text:'a',beforeLine:4,afterLine:4},{kind:'modified',text:'let x = 2;',beforeLine:5,afterLine:5},
    {kind:'omitted',omitted:3,text:''},{kind:'removed',text:'z',beforeLine:9}];
  const {parts} = actionOf({name:'replace',kind:'edit',rawInput:{path:'a.js',at:'x = 1',text:'x = 2'},rawOutput:{mutationRender:[{path:'a.js',model:{rows}}]}});
  assert.deepEqual(parts,[{before:'a\nlet x = 1;\n',after:'a\nlet x = 2;\n',oldLine:4,line:4},{before:'z\n',after:'',oldLine:9,line:9}]);
});

test('an edit without its change in the result shows the one of the arguments',() => {
  const {before,after} = actionOf({name:'Edit',kind:'edit',rawInput:{file_path:'a.js',old_string:'one',new_string:'two'}});
  assert.deepEqual([before,after],['one','two']);
  // Nobody told whether the file is new, so an empty text before the change would claim too much.
  assert.notEqual(actionOf({name:'write',kind:'edit',rawInput:{path:'a.js',content:'two'}}).before,'');
});

test('a failed edit keeps the change that the agent wanted, and the reason comes first',() => {
  const {error,after} = actionOf({name:'replace',kind:'edit',status:'failed',rawInput:{path:'a.js',at:'one',text:'two'},
    content:said('EDIT_FAILED\n\nFailed: STALE\n  Reason: The text is not in the file.')});
  assert.equal(error.split('\n')[0],'The text is not in the file.');
  assert.equal(after,'two');
});

test('a command shows its own output and not the header for the model',() => {
  const action = actionOf({name:'bash',kind:'execute',rawInput:{command:'ls',description:'List the files'},
    content:said('session: 23\nstatus: completed\noutput:\na.js'),rawOutput:{output:'a.js\n',exitCode:0,status:'completed'}});
  assert.deepEqual([action.output,action.exit,action.purpose],['a.js\n',0,'List the files']);
  assert.equal(actionOf({name:'bash',kind:'execute',rawInput:{command:'npm start'},rawOutput:{output:'',status:'running'}}).exit,undefined);
});

test('a search shows its matches by file',() => {
  const plain = {name:'search',kind:'search',rawInput:{query:'word'}};
  assert.deepEqual(actionOf({...plain,content:said('Anchors: x\n/work/app/a.js:4:1-4 SEARCH#1A:1:line\n  a ⟦word⟧\n\nb.js:9: word')}).matches,
    [{path:'a.js',lines:[[4,'a word']]},{path:'b.js',lines:[[9,' word']]}]);
  assert.equal(actionOf({...plain,content:said('No files found')}).matches,undefined);
});

test('a file that the agent read keeps the numbers of its lines',() => {
  const read = {name:'Read',kind:'read',rawInput:{file_path:'a.js'}};
  const {text,line} = actionOf({...read,content:said('```\n7\tone\n8\ttwo\n```')});
  assert.deepEqual([text,line],['one\ntwo\n',7]);
  assert.deepEqual(actionOf({...read,content:said('28 lines'),rawOutput:{startLine:1,endLine:28}}).range,[1,28]);
});

test('a picture in a result is a picture',() => {
  const picture = {type:'image',data:btoa('pixels'),mimeType:'image/png'};
  const {pictures,output} = actionOf({name:'read',kind:'read',rawInput:{path:'a.png'},content:[...said('a.png'),{type:'content',content:picture}]});
  assert.deepEqual([pictures,output],[[picture],'a.png']);
});

test('a sound, a file and a resource in a result show as in an answer',() => {
  const block = content => ({type:'content',content}),sound = {type:'audio',data:btoa('beep'),mimeType:'audio/wav'};
  const blocks = [...said('done'),block(sound),block({type:'resource_link',uri:'file:///work/app/my%20plan.md',name:'Plan'}),
    block({type:'resource',resource:{uri:'shop://notes/today',mimeType:'text/markdown',text:'# Today'}}),block({type:'resource_link',uri:'https://shop.example/a',name:'Shop'})];
  const wanted = [['given','Sound.wav',undefined],['file','my plan.md','Plan'],['given','today.md',undefined]];
  const seen = ({files}) => files.map(({embed,path,words}) => [embed,path.split('/').at(-1),words]);
  for (const call of [{name:'order',kind:'other'},{name:'bash',kind:'execute',rawInput:{command:'make'}},{name:'read',kind:'read',rawInput:{path:'a.md'}}]) {
    const action = actionOf({...call,content:blocks});
    assert.deepEqual(seen(action),wanted,call.name);
    assert.equal(action.output,'done\nShop: https://shop.example/a');
  }
  const {call,steps} = chat();
  call({...script,status:'completed',rawInput:{code:'go()'},content:blocks});
  assert.deepEqual(seen(steps()[0]),wanted);
  // An edit shows them below its last file.
  const edit = actionOf({name:'edit',kind:'edit',rawInput:{path:'a.js'},content:[block(sound)],rawOutput:{results:{path:'/work/app/a.js',before:'a',after:'b'}}});
  assert.deepEqual([edit.after,seen(edit)],['b\n',wanted.slice(0,1)]);
});

test('a picture whose data is not in the history says so',() => {
  const {pictures,output} = actionOf({name:'read',kind:'read',rawInput:{path:'a.png'},content:[{type:'content',content:{type:'image',data:'',mimeType:'image/png'}}]});
  assert.deepEqual([pictures,output],[undefined,'A picture that the history does not keep']);
});

test('another tool says what it did, and on what',() => {
  const click = actionOf({name:'computer_click',title:'computer_click',kind:'other',rawInput:{window:'w1',target:"getByRole('button',{name:'Send'})"},
    rawOutput:{metadata:{semanticAction:{dom:{title:'Shop'}}}}});
  assert.deepEqual([click.words[0],click.path],['Clicked','button “Send” · Shop']);
  const other = actionOf({name:'mcp__shop__order',title:'mcp__shop__order',kind:'other',rawInput:{item:'mug',count:2,options:{}}});
  assert.deepEqual([other.name,other.path],['order','item: mug · count: 2']);
});
