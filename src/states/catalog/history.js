const {text} = require('world');
const step = (id, command, {seconds = 1,line,length,...more} = {}) => ({toolCallId:id,name:'bash',title:'bash',kind:'execute',rawInput:{command},
  content:[{type:'content',content:text('ok')[0]}],...more,_meta:{'app.circus/durationMs':seconds * 1000,...(line && {'app.circus/workLine':line}),...(length && {'app.circus/workPart':length})}});
const edited = {toolCallId:'e1',name:'edit',title:'edit',kind:'edit',rawInput:{path:'src/pay.js'},content:[{type:'diff',changes:[{path:'/home/ada/shop/src/pay.js'}],
  patch:{text:'--- a/src/pay.js\n+++ b/src/pay.js\n@@ -5,1 +5,1 @@\n-charge(order.total)\n+charge(order.total, order.id)\n'}}]};
const failed = step('b2','npm test',{status:'failed',seconds:14});
const SETTINGS = {summaries:{enabled:true,prompt:null,agents:{}},extensions_off:[]};
const LINE = 'Made the payment safe to repeat and ran the tests';
/** The agent worked twice, and the side panel shows its steps. */
const history = (name, last, {steps = [step('b1','npm ci',{seconds:3}),edited,failed,step('b3','npm test')],more = [],lines = false,panel = true,about,width} = {}) => ({name,about,width,
  world:{host:lines ? {keptSettings:SETTINGS} : {}},async open(stage) {
    stage.work('retry','Make the payment safe');
    for (const one of steps) stage.step('retry',one);
    stage.write('retry','The payment is safe.');
    // Two blocks at the same moment are one.
    if (more.length) await stage.pause(1100);
    for (const one of more) stage.step('retry',one);
    if (more.length) await stage.pause(50);
    if (more.length) stage.write('retry','The tests pass too.','said2');
    stage.rest('retry');
    await stage.see(['#chat','The payment is safe.']);
    if (panel) await openHistory(stage);
    await last?.(stage);
  }});
async function openHistory({press,find,until}) {
  await press(['button','Open side panel']);
  const tab = await until(() => find(['#paneTabs [role=tab]','History'])[0] ?? find(['#docNew .view-row','History'])[0],'the tab History');
  await press(tab);
}
const choose = name => async ({press,see}) => {
  await press('.history-bar [data-pick]');
  await press(['.pop.show .pop-row',name]);
  await see(['.history-bar',name]);
};
const many = Array.from({length:12},(_, index) => step('n' + index,'npm test -- part ' + index));

module.exports = {place:'History of the steps',states:[
  history('All steps'),
  history('Work in two blocks',undefined,{more:[step('c1','npm run lint'),step('c2','npm run build',{seconds:22})]}),
  history('Choice of the steps',({press}) => press('.history-bar [data-pick]')),
  history('Only failed steps',choose('Failed steps')),
  history('Only slow steps',choose('Steps over 10 s')),
  history('Only changed files',choose('Changed files')),
  history('No steps yet',undefined,{steps:[]}),
  history('Steps in a narrow window',undefined,{width:420}),
  history('Work has a line about it',undefined,{lines:true,panel:false,steps:[step('b1','npm ci',{line:LINE}),edited,step('b3','npm test')]}),
  history('Lines about the work in the panel',undefined,{lines:true,steps:[step('b1','npm ci',{line:LINE}),edited,step('b3','npm test')],more:[step('c1','npm run lint',{line:'Checked the style and built the shop'}),step('c2','npm run build',{seconds:22})]}),
  history('Long work in parts',({press}) => press('#chat .work-group > summary'),{lines:true,panel:false,
    steps:many.map((one, index) => index % 4 ? one : step('n' + index,'npm test -- part ' + index,{line:index ? undefined : LINE,length:{line:['Installed the packages','Changed the payment','Ran all tests'][index / 4],last:'n' + (index + 3)}}))})
]};
