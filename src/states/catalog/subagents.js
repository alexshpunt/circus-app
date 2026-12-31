const {text,minutesAgo} = require('world');
const child = (sessionId, state, more) => ({sessionUpdate:'subagent_update',sessionId,state,...more});
const given = (messageId, to, words, from = 'retry') => ({sessionUpdate:'session_message',messageId,senderSessionId:from,recipientSessionId:to,content:text(words)});
const call = (toolCallId, command, more) => ({sessionUpdate:'tool_call_update',toolCallId,name:'bash',kind:'execute',status:'completed',rawInput:{command},content:[{type:'content',content:{type:'text',text:'12 tests passed'}}],...more});
const RUNS = {state:'running'},DONE = {state:'idle',stopReason:'end_turn'},STOPPED = {state:'idle',stopReason:'cancelled'};
const FAILED = {state:'idle',stopReason:'error',error:{code:1,message:'The model did not answer'}};
const TEAM = [['review','Reviewer','Read the diff of the cart.\n\nReport only **real** problems.'],['tests','Tester','Run the tests of the cart'],['docs','Writer','Compare the readme with the code']];
const past = updates => updates.map(update => ({...update,_meta:{'app.circus/time':minutesAgo(1)}}));
const start = ({host,work}, team = TEAM) => {
  work('retry','Check the shop before the release');
  for (const [id,title,task] of team) {
    host.tell('retry',child(id,RUNS,{title}));
    host.tell('retry',given('to-' + id,id,task));
  }
};
const end = ({host}, states) => {for (const [id,state] of Object.entries(states)) host.tell('retry',child(id,state))};
const ask = ({host}) => {
  host.tell('retry',child('docs',{state:'requires_action'}));
  host.ask('docs',{id:'q1',method:'session/request_permission',params:{sessionId:'docs',title:'Allow this command?',
  options:[{optionId:'no',name:'Deny',kind:'reject_once'},{optionId:'yes',name:'Allow',kind:'allow_once'}],subject:{type:'command',command:'npm run docs',cwd:'/home/ada/shop'}}});
};
/** team: who starts. last: what comes then. */
const step = (name, last, {team,world} = {}) => ({name,world,async open(stage) {
  start(stage,team);
  await stage.see('.subagents .subagent');
  await last?.(stage);
}});
const view = (name, id, before, words, more) => step(name,async stage => {
  await before?.(stage);
  await stage.press('.subagent[data-subagent=' + id + ']');
  await stage.see(['.subagent-view',words]);
},more);
const works = ({host}) => {
  host.tell('review',{sessionUpdate:'state_update',state:'running'});
  host.tell('review',call('c1','npm test'));
  host.tell('review',call('c2','npm run lint',{status:'in_progress',content:[]}));
};
const answer = ({host}) => host.tell('review',{sessionUpdate:'agent_message',messageId:'a1',content:text('The cart has no problems.\n\n- The totals are right.\n- Each order pays once.')});

module.exports = {place:'Subagents',states:[
  step('One subagent works',undefined,{team:TEAM.slice(0,1)}),
  step('Several subagents work'),
  step('Twenty subagents',undefined,{team:Array.from({length:20},(_, n) => ['s' + n,'Reader ' + (n + 1),'Read part ' + (n + 1) + ' of the log'])}),
  step('Very long name and task',undefined,{team:[['review','Reviewer of everything that has to do with '.repeat(3),'Read the diff of the cart. '.repeat(20)]]}),
  step('Subagent asks you',async stage => {ask(stage);await stage.see('.ask')}),
  step('Subagents finished',async stage => {end(stage,{review:DONE,tests:DONE,docs:DONE});await stage.see(['.subagents .argument','all finished'])}),
  step('One failed and one was stopped',async stage => {end(stage,{review:DONE,tests:FAILED,docs:STOPPED});await stage.see(['.subagents .argument','1 failed'])}),
  step('Only subagent failed',async stage => {end(stage,{review:FAILED});await stage.see('.subagents.failed')},{team:TEAM.slice(0,1)}),
  step('Step that waits for a subagent',async stage => {
    stage.host.tell('retry',call('wait','',{name:'wait',kind:'other',title:'Wait for agents',rawInput:{},content:[{type:'session',sessionId:'review'}]}));
    await stage.see('.subagent-link');
  }),
  step('Work with subagents is over',async stage => {
    end(stage,{review:DONE,tests:DONE,docs:DONE});
    stage.write('retry','The shop is ready.');
    stage.rest('retry');
    await stage.see(['.work-heading','3 subagents']);
  }),
  view('Work of a subagent that goes on','review',works,'Works for'),
  view('Subagent did nothing yet','review',undefined,'Works for'),
  view('Work with the result','review',async stage => {works(stage);stage.host.tell('review',call('c2','npm run lint'));answer(stage);end(stage,{review:DONE})},'The cart has no problems'),
  view('Work of a subagent that failed','tests',stage => end(stage,{tests:FAILED}),'The model did not answer'),
  view('Work of a subagent that was stopped','tests',stage => end(stage,{tests:STOPPED}),'Stopped'),
  view('Work of a subagent that asks you','docs',ask,'Waits for your answer in the chat'),
  view('Notice in the work of a subagent','review',stage => {works(stage);stage.host.tell('review',{sessionUpdate:'notice',severity:'warning',title:'The disk is almost full'})},'The disk is almost full'),
  ...[['Work of an earlier subagent',{pages:{tests:past([call('old','npm test'),{sessionUpdate:'agent_message',messageId:'old-answer',content:text('The totals are right.')}])}},'The totals are right'],
    ['Work of a subagent loads',{host:{answerCore:({op,session}) => op !== 'line' && session === 'tests' ? new Promise(() => {}) : undefined}},'Loading its work'],
    ['Work of a subagent did not load',{host:{answerCore:({op,session}) => op !== 'line' && session === 'tests' ? {error:'The file is damaged'} : undefined}},'did not load']].map(([name,more,words]) => ({name,
    world:w => ({list:[w.newChat(),w.chat('retry','Payment retries','pi',{saved:{real:{session:'retry',children:[{id:'tests',title:'Tester',task:'Run the tests of the cart',state:'done',began:Date.now() - 60_000,end:Date.now() - 50_000,at:Date.now() - 60_000}]}}})],...more}),
    async open({see,press}) {
      await press('.work-heading');
      await press('.subagent[data-subagent=tests]');
      await see(['.subagent-view',words]);
    }}))
]};
