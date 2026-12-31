const {text,said} = require('world');
const call = (id, name, kind, rawInput, more) => ({toolCallId:id,name,title:name,kind,rawInput,...more});
const output = words => ({content:[{type:'content',content:text(words)[0]}]});
/** The whole file as one hunk of a Git patch. */
const edit = (path, before, after) => {
  const old = (before ?? '').split('\n').slice(0,-1),next = after.split('\n').slice(0,-1);
  const common = old.filter(line => next.includes(line)),lines = [];
  for (const line of common.concat(undefined)) {
    while (old.length && old[0] !== line) lines.push('-' + old.shift());
    while (next.length && next[0] !== line) lines.push('+' + next.shift());
    if (line !== undefined) {lines.push(' ' + old.shift());next.shift();}
  }
  const count = sign => lines.filter(line => line[0] !== sign).length;
  const text = [`diff --git a${path} b${path}`,before === null ? '--- /dev/null' : `--- a${path}`,`+++ b${path}`,`@@ -${before === null ? 0 : 1},${count('+')} +1,${count('-')} @@`,...lines,''].join('\n');
  return {content:[{type:'diff',changes:[{path}],patch:{text}}]};
};
/** The agent did these steps and answered, or it still works. */
const work = (name, steps, {ends = true,opens = ends,about,last} = {}) => ({name,about,async open(stage) {
  stage.work('retry','Work on it');
  for (const step of steps) step.sessionUpdate ? stage.host.tell('retry',step) : stage.step('retry',step);
  if (ends) {
    stage.write('retry','Done.');
    stage.rest('retry');
    await stage.see(['#chat','Done.']);
  }
  if (opens) await stage.press('#chat .turn:last-child .work-group > summary');
  await last?.(stage);
}});
const openLast = async ({find,press,until}) => press(await until(() => find('#chat .turn:last-child .work-list > details:not([open]) > summary').at(-1),'a step'));
const PAY = "export async function pay(order) {\n  const receipt = await charge(order.total);\n  return receipt;\n}\n",PAID = PAY.replace('order.total','order.total, order.id').replace('  const','  if (order.paid) return order;\n  const');
const read = call('r1','read','read',{path:'src/pay.js'},output(PAY)),ran = call('b1','bash','execute',{command:'npm test'},output('12 tests passed'));
const usual = [read,call('r2','read','read',{path:'src/bank.js'},output('export async function charge() {}')),call('s1','grep','search',{pattern:'charge'},output('src/pay.js:2')),
  call('e1','edit','edit',{path:'src/pay.js'},edit('/home/ada/shop/src/pay.js',PAY,PAID)),ran];

module.exports = {place:'Steps of the agent',states:[
  work('Work is folded',usual,{opens:false}),
  work('Work is open',usual),
  work('Agent works, steps come',[...usual.slice(0,3),call('b2','bash','execute',{command:'npm test'},{status:'in_progress'})],{ends:false}),
  work('Several steps run at once',['npm test','npm run lint','npm run build'].map((command, index) => call('p' + index,'bash','execute',{command},{status:'in_progress'})),{ends:false}),
  work('Step waits for its turn',[call('b2','bash','execute',{command:'npm test'},{status:'pending'})],{ends:false}),
  work('Command and its output',[ran],{last:openLast}),
  work('Command with a very long output',[call('b1','bash','execute',{command:'npm run build -- --verbose'},output(Array.from({length:300},(_, line) => `[${line}] built part ${line}`).join('\n')))],{last:openLast}),
  work('Command with colors',[call('b1','bash','execute',{command:'npm test'},output('\u001b[32m✓ pays once\u001b[0m\n\u001b[31m✗ pays twice\u001b[0m'))],{last:openLast}),
  work('Command failed',[call('b1','bash','execute',{command:'npm test'},{status:'failed',...output('1 test failed\n\nExpected 1, got 2\n\nCommand exited with code 1')})],{last:openLast}),
  work('Command runs, its output comes',[call('b1','bash','execute',{command:'npm test'},{status:'in_progress',...output('✓ pays once\n✓ keeps the order\n')})],{ends:false}),
  work('File that was read',[read],{last:openLast}),
  work('File that is missing',[call('r1','read','read',{path:'src/none.js'},{status:'failed',...output('ENOENT: no such file src/none.js')})],{last:openLast}),
  work('Picture that was read',[call('r1','read','read',{path:'logo.svg'},{content:[{type:'content',content:{type:'image',mimeType:'image/svg+xml',data:btoa('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160"><rect width="240" height="160" fill="#f3d9a4"/></svg>')}}]})],{last:openLast}),
  work('Edit with its diff',[call('e1','edit','edit',{path:'src/pay.js'},edit('/home/ada/shop/src/pay.js',PAY,PAID))],{last:openLast}),
  work('New file',[call('w1','write','edit',{path:'src/tax.js',content:PAY},edit('/home/ada/shop/src/tax.js',null,PAY))],{last:openLast}),
  work('Deleted and moved files',[call('d1','delete','delete',{path:'src/old.js'}),call('m1','move','move',{from:'src/a.js',to:'src/b.js'})]),
  work('Edit failed',[call('e1','edit','edit',{path:'src/pay.js',oldText:'a',newText:'b'},{status:'failed',...output('The text was not found in src/pay.js')})],{last:openLast}),
  work('Search in files',[call('s1','grep','search',{pattern:'charge',path:'src'},output('src/pay.js:5:  const receipt = await charge(order.total);\nsrc/bank.js:1:export async function charge() {}'))],{last:openLast}),
  work('Web page that was fetched',[call('f1','fetch','fetch',{url:'https://example.com/prices'},output('# Prices\n\nBread costs 3.20.'))],{last:openLast}),
  work('Unknown tool',[call('o1','shop_orders','other',{day:'2026-12-30',limit:10},output('{"orders":[{"id":1,"total":3.2}]}'))],{last:openLast}),
  work('Script that calls other tools',[call('x1','codemode','other',{code:"const a=await tools.read({path:'src/pay.js'});await tools.bash({command:'npm test'});return a.length"},output('231'))],{last:openLast}),
  work('Thought of the agent',[{sessionUpdate:'agent_thought',messageId:'t1',content:text('The bank answers late, so a second try could pay twice.\n\n**The key** must stay the same.')},ran],{last:async ({press}) => press('#chat .turn:last-child .thought > summary')}),
  work('Agent thinks right now',[{sessionUpdate:'agent_thought',messageId:'t1',content:text('The bank answers late, so')}],{ends:false}),
  work('Plan of the agent',[{sessionUpdate:'plan_update',plan:{type:'items',entries:[{content:'Read the payment',status:'completed',priority:'medium'},{content:'Keep the key',status:'in_progress',priority:'medium'},{content:'Test a retry',status:'pending',priority:'medium'}]}}],{ends:false}),
  work('Step was stopped',[call('b1','bash','execute',{command:'npm run watch'},{status:'cancelled'})],{last:openLast}),
  {name:'User stopped the agent',async open({work,step,write,rest,see}) {
    work('retry','Run everything');
    step('retry',ran);
    write('retry','I began with the');
    rest('retry','cancelled');
    await see(['#chat','I began with the']);
  }},
  work('Very many steps',Array.from({length:60},(_, index) => call('n' + index,'bash','execute',{command:'npm test -- part ' + index},output('ok')))),
  {name:'Steps of an old turn from the history',world:{pages:{retry:[]},talks:{retry:[said(5,true,'Hello'),said(4,false,'Hi')]}},async open({press}) {await press(['button','Open the side panel']).catch(() => {})}}
]};
