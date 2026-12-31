const {text} = require('world');
const inHours = hours => new Date(Date.now() + hours * 3_600_000).toISOString();
const meter = (window, usedPercent, resetsAt) => ({meterId:window,window,usedPercent,resetsAt});
const pools = (hours, week, more = []) => [{poolId:'plan',meters:[meter('PT5H',hours,inHours(2)),meter('P7D',week,inHours(60)),...more]}];
const openUsage = ({press}) => press('#contextChip');
/** The agent told how full its context is. told: its limits. last: what comes after it. */
const usage = (name, {used = 48_000,size = 200_000,limits,more,report,host,last = openUsage,about,width} = {}) => ({name,about,width,world:{host:{...(limits && {pools:limits}),...(report && {contexts:{retry:report}}),...host}},async open(stage) {
  if (limits) stage.host.tellNews('quota/status_update',{pools:limits});
  stage.host.tell('retry',{sessionUpdate:'usage_update',used,size,...more});
  await stage.see('#contextChip');
  await last?.(stage);
}});
const SPENT = {cost:{amount:.264,currency:'USD'},cumulativeUsage:{totalTokens:117500,inputTokens:116300,cachedReadTokens:72500,outputTokens:1200}};
const pays = subscription => ({...SPENT,_meta:{'app.circus/subscription':subscription}});
const REPORT = {used:48_000,size:200_000,parts:[
  {kind:'prompt',items:[{name:'Base prompt',tokens:3000,text:'You help with a shop.'},{name:'AGENTS.md',tokens:1200,detail:'/home/ada/shop/AGENTS.md',text:'# Shop\n\nRun the tests.'}]},
  {kind:'tools',items:[{name:'read',tokens:400,text:'{"path":"string"}'},{name:'bash',tokens:900,text:'{"command":"string"}'}]},
  {kind:'talk',items:[{name:'user',role:'user',tokens:900,text:'How can we avoid charging twice on a retry?'},{name:'assistant',role:'assistant',tokens:41_000,text:'Use the same order ID on every retry.'},
    {name:'user',role:'user',tokens:600,text:'And now?',requestOnly:'added',source:'notes'},
    {name:'assistant',role:'assistant',tokens:500,text:'Now with the key.',requestOnly:'changed',source:'notes'},{name:'user',role:'user',tokens:300,text:'Forget it.',requestOnly:'removed',source:'notes'}]}
]};
const compaction = (name, fields, facts, {last,isRunning,about} = {}) => ({name,about,async open(stage) {
  if (isRunning) stage.work('retry','/compact');
  stage.host.tell('retry',{sessionUpdate:'compaction_update',compactionId:'k1',...fields,_meta:facts});
  await stage.see(isRunning ? '#chat .compact-run' : '#chat .compact,#chat .compact-notice');
  await last?.(stage);
}});
const SUMMARY = {status:'completed',summary:text('## Goal\n\nPay once for each order.\n\n## Done\n\n- The order ID is the key\n- The bank keeps the receipt')};

const modelOf = (provider, [id,size,input,output,images = true]) => ({value:provider + '/' + id,name:id,...(size && {_meta:{'app.circus/model':{size,input,output,images}}})});
const PROVIDERS = {Anthropic:[['claude-opus-5-5',200_000,5,25],['claude-sonnet-5-5',1_000_000,3,15],['claude-haiku-5-5',200_000,1,5]],OpenAI:[['gpt-6.3',272_000,5,30],['gpt-6-luna',128_000,.25,2,false]],
  OpenRouter:[...Array.from({length:14},(_, n) => ['maker/model-' + (n + 1),128_000 + n * 1000,.075,1.2,false]),['maker/a-very-long-name-of-a-model-with-all-its-dates-and-sizes-2026-12-30-preview',8000,.1,.3,false]]};
const models = (names = Object.keys(PROVIDERS), currentValue = 'Anthropic/claude-sonnet-5-5') => ({configId:'model',category:'model',name:'Model',type:'select',currentValue,
  options:names.map(name => ({groupId:name,name,options:PROVIDERS[name].map(model => modelOf(name,model))}))});
const levels = (names, currentValue) => ({configId:'level',category:'thought_level',name:'Reasoning',type:'select',currentValue,options:names.map(value => ({value,name:value}))});
const LEVELS = ['minimal','low','medium','high','xhigh','max'];
/** Pi offers these options, and the chat has used so much. */
const choice = (name, {options = [models(),levels(LEVELS,'medium')],used = 48_000,stored,last,button = 'Model (Ctrl+L)',width} = {}) => ({name,stored,width,world:({agents}) => ({agents:agents().map(agent => agent.id === 'pi' ? {...agent,options} : agent)}),async open(stage) {
  stage.host.tell('retry',{sessionUpdate:'config_option_update',configOptions:options});
  stage.host.tell('retry',{sessionUpdate:'usage_update',used,size:1_000_000});
  await stage.see('#contextChip');
  if (button) await stage.press(['button',button]);
  await last?.(stage);
}});

module.exports = {place:'Models, context and limits',states:[
  choice('Models of several providers',{last:({press}) => press(['.pop.show button','OpenRouter'])}),
  choice('Last models come first',{stored:{'circus.recent-models':{pi:['OpenAI/gpt-6.3','Anthropic/claude-opus-5-5']}}}),
  choice('Models of one provider',{options:[models(['Anthropic']),levels(LEVELS,'medium')]}),
  choice('Search for a model',{last:({type}) => type('.pop.show input','luna')}),
  choice('No model has these words',{last:({type}) => type('.pop.show input','bread')}),
  choice('Very long name of a model',{last:({type}) => type('.pop.show input','very-long')}),
  choice('Model is too small for the chat',{used:240_000,last:async ({type,press,see}) => {
    await type('.pop.show input','luna');
    await press(['.pop.show .pop-row','gpt-6-luna']);
    await see(['.pop.show button','Compact and switch']);
  }}),
  choice('Very long model below the message field',{options:[models(undefined,'OpenRouter/' + PROVIDERS.OpenRouter.at(-1)[0]),levels(LEVELS,'medium')],button:null}),
  choice('Reasoning with many levels',{button:'Reasoning (Shift+Tab)'}),
  choice('Reasoning with two levels',{options:[models(),levels(['off','on'],'on')],button:'Reasoning (Shift+Tab)'}),
  choice('Agent without models and levels',{options:[],button:null}),
  choice('Models in a narrow window',{width:420}),

  usage('Context is nearly empty',{used:2000,last:null}),
  usage('Reading of the context',{last:async ({hover,see}) => {
    await hover('#contextChip');
    (await see('#contextChip')).focus({focusVisible:true});
    await see('#contextReading');
  }}),
  usage('Context is nearly full',{used:193_000,last:null}),
  usage('Agent tells only the total of the context'),
  usage('Parts of the context',{report:REPORT}),
  usage('Part of the context is open',{report:REPORT,last:async stage => {
    await openUsage(stage);
    await stage.press('[data-key=talk] > summary');
    await stage.press('[data-key=talk] .context-item > summary');
  }}),
  usage('Context during the work',{report:REPORT,last:async stage => {
    stage.work('retry');
    await openUsage(stage);
  }}),
  usage('Agent reports no limits',{host:{pools:[]}}),
  usage('Limits are far away',{limits:pools(12,34)}),
  usage('Limit is near',{limits:pools(86,34)}),
  usage('Limit is used up',{limits:pools(100,91)}),
  usage('Many limits',{limits:[...pools(40,55,[meter('P1M',20,inHours(400))]),{poolId:'opus',label:'Opus',meters:[meter('P7D',97,inHours(60))]},{poolId:'extra',label:'A plan with a very long name for a whole team of bakers',meters:[meter('P7D',5)]}]}),
  usage('Subscription covers the cost',{more:pays(true)}),
  usage('Key pays the cost',{more:pays(false)}),
  usage('Nobody knows who pays',{more:SPENT}),
  usage('Agent reports tokens without a cost',{more:{cumulativeUsage:{...SPENT.cumulativeUsage,inputTokens:3_657_745}}}),
  usage('Usage in a narrow window',{width:420,limits:pools(86,34),report:REPORT}),
  {name:'Work waits for the limit',about:'The agent named the time when the limit is over.',async open({host,work,see}) {
    host.tellNews('quota/status_update',{pools:pools(100,40)});
    work('retry');
    host.tell('retry',{sessionUpdate:'state_update',state:'idle',stopReason:'error',error:{code:-32003,message:'You reached your limit',data:{resetsAt:inHours(2)}}});
    await see(['#chat','Limit until']);
  }},

  compaction('Context is compacted by the user',{status:'in_progress'},{'app.circus/compactionReason':'manual'},{isRunning:true}),
  compaction('Context is compacted by itself',{status:'in_progress'},{'app.circus/compactionReason':'threshold'},{isRunning:true}),
  compaction('Context was too long and is compacted',{status:'in_progress'},{'app.circus/compactionReason':'overflow'},{isRunning:true}),
  compaction('Context was compacted',SUMMARY,{'app.circus/tokensBefore':182_340,'app.circus/firstKept':'m0'}),
  compaction('Summary of the compaction',SUMMARY,{'app.circus/tokensBefore':182_340,'app.circus/firstKept':'m0'},{last:({press}) => press('#chat .compact > summary')}),
  compaction('Compaction without details',SUMMARY),
  compaction('Compaction failed',{status:'failed',error:{code:-32603,message:'400 prompt is too long'}}),
  compaction('Compaction was cancelled',{status:'cancelled'})
]};
