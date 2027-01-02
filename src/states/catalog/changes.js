const {withFiles,openView,chat,newChat} = require('side-panel');
const lines = (count, name = 'line') => Array.from({length:count},(_, index) => `${name}${index + 1}();`);
const fileHead = path => `diff --git a/${path} b/${path}\n--- a/${path}\n+++ b/${path}\n`;
/** The patch of a file whose lines change: {number of the line: new text, or nothing for a line that goes away}. */
function patchOf(path, old, change) {
  const next = old.flatMap((line, index) => index + 1 in change ? change[index + 1] === undefined ? [] : change[index + 1].split('\n') : [line]);
  const body = old.flatMap((line, index) => index + 1 in change ? ['-' + line,...change[index + 1] === undefined ? [] : change[index + 1].split('\n').map(one => '+' + one)] : [' ' + line]);
  return `${fileHead(path)}@@ -1,${old.length} +1,${next.length} @@\n${body.join('\n')}\n`;
}
const edited = (path, count, change) => ({path,stamp:path,patch:patchOf(path,lines(count),change)});
const created = (path, after) => ({path,stamp:path,created:true,after});
const pay = edited('src/pay.js',90,{4:'if (order.paid) return order;',5:undefined,60:'await charge(order);\nawait store(order);'});
const gone = {path:'src/old-bank.js',stamp:'gone',deleted:true,patch:`${fileHead('src/old-bank.js')}@@ -1,3 +0,0 @@\n-one();\n-two();\n-three();\n`};
const KINDS = [pay,created('src/new.js','one();\ntwo();\n'),gone,
  {path:'src/bank.js',from:'src/charge.js',stamp:'renamed',patch:'',before:undefined},
  {path:'run.sh',stamp:'mode',mode:true,patch:''},{path:'logo.png',stamp:'binary',binary:true,size:48_200},created('empty.txt','')];

/** The view Changes when Git tells this. found: the files, or the whole answer. */
const changes = (name, found, last, {sees = '#docChanges .changed-file',about,...options} = {}) => ({name,about,world:() => {
  const world = withFiles({},options)(),{answer} = world.disks[''];
  const git = request => {
    if (request.action !== 'changes' || options.slow || options.fails) return answer(request);
    return Array.isArray(found) ? {isRepository:true,files:found} : found;
  };
  return {...world,disks:{'':{answer:git}}};
},async open(stage) {
  await openView(stage,'Changes');
  await stage.see(sees);
  await last?.(stage);
}});
const said = words => ({sees:['#docChanges .no-changes',words]});
const file = name => ['#docChanges .changed-file',name];

module.exports = {place:'Changes',states:[
  changes('No changes',[],undefined,said('no uncommitted changes')),
  changes('Changes in the worktree of the chat',{isRepository:true,worktree:'/home/ada/dev/shop-keep-the-cart',files:[pay]},undefined,{sees:['#docChanges .files-count','1 file in shop-keep-the-cart']}),
  changes('No changes in the worktree of the chat',{isRepository:true,worktree:'/home/ada/dev/shop-keep-the-cart',files:[]},undefined,said('The folder shop-keep-the-cart has no')),
  changes('Folder without Git',{isRepository:false},undefined,said('not in a Git repository')),
  changes('Changes still load',[],undefined,{...said('Loading'),slow:['changes']}),
  changes('Git failed',[],undefined,{...said('Git does not answer'),fails:{changes:'Git does not answer'}}),
  changes('One changed file',[pay]),
  changes('One changed line',[edited('src/pay.js',9,{4:'if (order.paid) return order;'})]),
  changes('New, deleted, renamed and binary files',KINDS),
  changes('Files without lines to compare',KINDS.slice(3)),
  changes('Tree of the changed files',KINDS,({press}) => press('#docChanges .files-toggle')),
  changes('Tree of the changed files: nothing found',KINDS,async ({press,type,see}) => {
    await press('#docChanges .files-toggle');
    await type('#docChanges .file-tree input','invoice');
    await see(['#docChanges .tree-empty','No files match']);
  }),
  changes('Menu of a changed file',KINDS,async ({press,pressRight,see}) => {
    await press('#docChanges .files-toggle');
    await pressRight(['#docChanges .tree-row','pay.js']);
    await see('.pop.show');
  }),
  changes('Only one of the files shows',KINDS,async ({press}) => {
    await press('#docChanges .files-toggle');
    await press(['#docChanges .tree-row','new.js']);
  }),
  changes('Old and new side by side',KINDS,async ({press,see}) => {
    await press(['#docChanges button','Split']);
    await see('#docChanges .split-code');
  }),
  changes('Side by side over the whole window',KINDS,async ({press,see}) => {
    await press('#expandPanel');
    await press(['#docChanges button','Split']);
    await see('#docChanges .split-code');
  }),
  changes('Unchanged lines are open',[pay],async ({press,see}) => {
    await press('#docChanges .code-gap summary');
    await see(['#docChanges .code-row','line20();']);
  }),
  changes('Files are folded',KINDS,async ({press}) => {
    await press('#docChanges .changed-file[open] > summary');
    await press('#docChanges .changed-file[open] > summary');
  }),
  changes('Pointer over a block of changes',[pay],({hover}) => hover('#docChanges .code-row.added')),
  changes('Long change waits for a press',[created('data.txt',lines(3400).join('\n') + '\n'),pay],undefined,{sees:['#docChanges button','Show the lines']}),
  changes('Long change is open',[created('data.txt',lines(3400).join('\n') + '\n')],async ({press,see}) => {
    await press(['#docChanges button','Show the lines']);
    await see(['#docChanges .code-row','line1();']);
  },{sees:['#docChanges button','Show the lines']}),
  changes('Change is too long to show',[{path:'data.json',stamp:'large',large:true,added:90_000,removed:12},pay],undefined,{sees:['#docChanges .file-note','too long']}),
  changes('Many new files',Array.from({length:60},(_, index) => index < 40 ? created(`orders/order-${index + 1}.json`,'{}\n') : {path:`orders/order-${index + 1}.json`,created:true,unread:40,stamp:'u' + index}),({find}) =>
    find('#docChanges .file-note')[0].scrollIntoView(),{sees:'#docChanges .file-note'}),
  changes('Very long names and lines',[created('packages/the-shop-with-a-long-name/src/components/payments/a-very-long-name-of-a-component-that-pays-for-an-order.js','const words = "' + 'bread and cake '.repeat(40) + '";\n')]),
  changes('Comment on a changed line',[pay],async ({press,see,type}) => {
    await press('#docChanges .code-row.added .number');
    await see('#docChanges .review-thread');
    await press('#docChanges .review-thread [data-act=comment]');
    await type('#docChanges .review-thread textarea','Why does it return here?');
  }),
  changes('Comments on changes are in the list',[pay],async ({press,see,type,gone,key}) => {
    for (const [at,words] of [['.added','Why here?'],['.removed','Keep this line']]) {
      await press('#docChanges .code-row' + at + ' .number');
      await see('#docChanges .review-thread');
      await press('#docChanges .review-thread [data-act=comment]');
      await type('#docChanges .review-thread textarea',words);
      await key('Enter','#docChanges .review-thread textarea');
      await gone('#docChanges .review-thread');
    }
    await press('#docChanges .review-count');
    await see('#docChanges .review-list .jump-note');
  }),
  {name:'Other computer does not tell its changes',world:() => ({selected:'far',list:[newChat(),chat('far','Far shop','pi',{machine:'workstation'})],talks:{far:[]},
    disks:{workstation:{answer() {throw new Error('The computer workstation does not answer')}}}}),async open(stage) {
    await openView(stage,'Changes');
    await stage.see(['#docChanges .no-changes','does not answer']);
  }}
]};
