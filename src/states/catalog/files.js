const {picture,sound,film,moving,withFiles,openView,openLink,fileState,createDisk,chat,newChat,said,SHOP,answerLinks} = require('side-panel');
const LONG = 'a-very-long-name-of-a-file-that-somebody-exported-from-another-program-in-the-last-week-final-2.md';
const many = Array.from({length:260},(_, index) => ['orders/2026/order-' + String(index + 1).padStart(3,'0') + '.json','{}\n']);
const code = count => Array.from({length:count},(_, index) => `const order${index + 1} = await load(${index + 1});`).join('\n') + '\n';

/** The view Files without a file, over this disk. */
const tree = (name, more, options, last, sees = '#docFiles .tree-row') => ({name,world:withFiles(more,options),async open(stage) {
  await openView(stage,'Files');
  await last?.(stage);
  await stage.see(sees);
}});
const search = words => ({type}) => type('#docFiles .file-tree input',words);
const note = words => ['#docFiles .tree-empty',words];
// The page of a file is closed for the program around it, so nothing here can look into it.
const PAGE = '#docFiles iframe',drawn = ({pause}) => pause(900);
const problem = words => ['#docFiles .file-message',words];

/** A chat on another computer. */
const remote = (disk, change) => () => ({selected:'far',list:[newChat(),chat('far','Far shop','pi',{machine:'workstation'})],
  talks:{far:[said(5,true,'Where is the plan?'),said(4,false,'It is in [README.md](README.md).')]},disks:{'':createDisk(SHOP,{}),workstation:disk()},...change});
const GONE = 'The computer workstation does not answer';

module.exports = {place:'Files',states:[
  tree('Files of the project'),
  tree('Folder is open',{},{},({press}) => press('#docFiles .tree-row[title="src"]'),['#docFiles .tree-row','bank.js']),
  tree('Folders in folders and long names',{['docs/' + LONG]:'','docs/2026/12/29/morning/file.md':'',['a-folder-with-a-long-name-that-does-not-fit-in-the-panel/plan.md']:''},{},async ({press}) => {
    await press(['#docFiles .tree-row','docs']);
    for (const name of ['2026','12','29','morning']) await press(['#docFiles .tree-row',name]);
  },['#docFiles .tree-row','file.md']),
  tree('Many files in one folder',Object.fromEntries(many),{},async ({press}) => {
    await press(['#docFiles .tree-row','orders']);
    await press(['#docFiles .tree-row','2026']);
  },['#docFiles .tree-row','order-010.json']),
  tree('Empty folder',{},{only:true},undefined,note('No files here')),
  tree('Folder still loads',{},{slow:['look']},undefined,note('Loading')),
  tree('Folder cannot be read',{},{fails:{look:'Permission denied: /home/ada/shop'}},undefined,note('Permission denied')),
  tree('Search for a file',{'src/deep/inner/payment.js':''},{},search('pay'),['#docFiles .tree-row','payment.js']),
  tree('Search finds nothing',{},{},search('invoice'),note('No files match')),
  tree('Search finds more than it shows',Object.fromEntries(many),{},search('order'),note('200 of 260 files')),
  tree('Search still reads the names',{},{slow:['names']},search('pay'),note('Loading')),
  tree('Search failed',{},{fails:{names:'Git does not answer'}},search('pay'),note('Git does not answer')),
  {name:'Search does not know all files',about:'The computer stops at a number of names.',world:() => {
    const {disks,...world} = withFiles()(),{answer} = disks[''];
    return {...world,disks:{'':{answer:request => request.action === 'names' ? {names:['src/pay.js'],cut:true} : answer(request)}}};
  },async open(stage) {
    await openView(stage,'Files');
    await search('pay')(stage);
    await stage.see(note('knows only the first'));
  }},
  tree('Menu of a file in the tree',{},{},({pressRight}) => pressRight(['#docFiles .tree-row','README.md']),'.pop.show'),
  tree('Menu of a script in the tree',{},{},async ({press,pressRight,see}) => {
    await press('#docFiles .tree-row[title="src"]');
    await see(['#docFiles .tree-row','bank.js']);
    await pressRight('#docFiles .tree-row[title="src/pay.js"]');
  },'.pop.show'),
  tree('Menu of a folder in the tree',{},{},({pressRight}) => pressRight('#docFiles .tree-row[title="src"]'),'.pop.show'),
  tree('Menu of the program for the project',{},{},({press}) => press(['#docFiles button','Open in…']),'.pop.show'),
  fileState('Files of the answers stand first','README.md',undefined,{last:async ({press,see}) => {
    await press('#docFiles .files-toggle');
    await see(['#docFiles .tree-row','Artifacts']);
  }}),
  fileState('Tree floats over the file','src/pay.js',undefined,{last:({press}) => press('#docFiles .files-toggle')}),
  fileState('Tree stands next to the file','src/pay.js',undefined,{last:async ({press,see}) => {
    await press('#expandPanel');
    await see('#docFiles.tree-beside .tree-row');
  }}),
  fileState('Code','src/pay.js'),
  fileState('Code at a line','src/orders.js',code(120),{line:80,sees:['#docFiles .code-row','order80']}),
  fileState('One very long line','data.json','{"orders":[' + Array(400).fill('{"id":1,"total":3.2}').join(',') + ']}'),
  fileState('Long text shows only its start','shop.log','A line of a long log.\n'.repeat(110_000),{sees:['#docFiles .file-cut','start of the file']}),
  fileState('Empty file','empty.txt',''),
  fileState('Table as text','prices.csv'),
  fileState('Name of the file is long',LONG,'# Plan\n\nBake bread.\n'),
  fileState('Markdown with a picture, a table and code','plan.md','# Plan\n\nBake **bread** every day, see [the prices](prices.csv).\n\n![The shop](media/shop.png)\n\n| Day | Loaves |\n| --- | ---: |\n| Monday | 40 |\n| Friday | 90 |\n\n```js\nawait bake(40);\n```\n\n> Order the flour first.\n\n- [x] Oven\n- [ ] Flour\n',
    {more:{'media/shop.png':picture},sees:'#docFiles .md img[src]'}),
  fileState('Markdown names a picture that is gone','plan.md','# Plan\n\n![The shop](media/gone.png)\n\nThe picture of the shop is above.\n'),
  fileState('Web page','index.html',undefined,{sees:PAGE,last:drawn}),
  fileState('Web page without its picture','page.html','<!doctype html><h1>Bread</h1><img src="data:image/png;base64,AAAA" alt="A loaf"><p>Open from six.</p>',{sees:PAGE,last:drawn}),
  fileState('Web page with a script that fails','page.html','<!doctype html><h1>Bread</h1><p>Open from six.</p><button onclick="gone()">Order</button><script>document.querySelector("h1").append(" and cakes")<\/script>',{sees:PAGE,last:drawn}),
  fileState('Picture','media/shop.png',picture,{sees:'#docFiles .picture-frame img'}),
  fileState('Picture is larger than the panel','media/large.png',() => picture(3200,5000),{sees:'#docFiles .picture-frame img'}),
  fileState('Very wide and low picture','media/line.png',() => picture(2400,60),{sees:'#docFiles .picture-frame img'}),
  fileState('Very small picture','media/dot.png',() => picture(16,10),{sees:'#docFiles .picture-frame img'}),
  fileState('Drawing as SVG','logo.svg',undefined,{sees:'#docFiles .picture-frame img'}),
  fileState('Moving picture','media/moving.gif',moving,{sees:'#docFiles .film-bar'}),
  fileState('Film','media/film.webm',film,{sees:'#docFiles .film-bar'}),
  fileState('Film plays','media/film.webm',film,{sees:'#docFiles .film-bar',last:({press}) => press('#docFiles [data-run=toggle]')}),
  fileState('Film: choice of the speed','media/film.webm',film,{sees:'#docFiles .film-bar',last:({press}) => press('#docFiles .film-rate')}),
  fileState('Sound','media/bell.wav',sound,{sees:'#docFiles .sound-bar'}),
  fileState('Sound: choice of the speed','media/bell.wav',sound,{sees:'#docFiles .sound-bar',last:({press}) => press('#docFiles .film-rate')}),
  fileState('File without a view','bin/shop.pak',[1,0,2,0,3],{sees:problem('no view for PAK files')}),
  fileState('File without a view: other programs','bin/shop.pak',[1,0,2,0,3],{last:async ({press,see}) => {
    await press(['#docFiles .file-message button','Open in another program…']);
    await see('.pop.show');
  }}),
  fileState('Broken picture','media/broken.png',[137,80,78,71,0,1],{sees:problem('no view for PNG files')}),
  fileState('Broken film','media/broken.webm',[26,69,0,1],{sees:problem('no view for WEBM files')}),
  fileState('File cannot be read','secret.txt','secret',{change:disk => disk.refuse('secret.txt','Permission denied'),sees:problem('Permission denied')}),
  fileState('File still loads','plan.md','# Plan\n',{slow:['read'],sees:problem('Loading')}),
  {name:'Large file loads in parts',world:() => {
    const {disks,...world} = fileState('','media/large.wav',new Uint8Array(3 * 1024 * 1024)).world(),{answer} = disks[''];
    return {...world,disks:{'':{answer:request => request.action === 'read' ? new Promise(done => {if (request.from < 2 * 1024 * 1024) setTimeout(() => done(answer(request)),400)}) : answer(request)}}};
  },async open(stage) {
    await openLink(stage,'media/large.wav');
    await stage.see(problem('of 3.0 MB'));
  }},
  {name:'File was deleted while it is open',world:() => {
    const world = fileState('','plan.md','# Plan\n\nBake bread.\n').world(),{answer} = world.disks[''];
    window.isDeleted = false;
    return {...world,disks:{'':{answer:request => window.isDeleted && ['find','read'].includes(request.action) && [request.name,request.path].includes('plan.md') ? null : answer(request)}}};
  },async open(stage) {
    await openLink(stage,'plan.md');
    await stage.see(['#docFiles .md','Bake bread.']);
    window.isDeleted = true;
    await stage.see(problem('no longer there'));
  }},
  fileState('Program menu of a file','src/pay.js',undefined,{last:async ({press,see}) => {
    await press(['#docFiles button','Open in…']);
    await see('.pop.show');
  }}),
  fileState('Program did not start','README.md',undefined,{fails:{open:'VS Code is not on this computer'},last:async ({press,see}) => {
    await press('#docFiles .open-with .main-cell');
    await see(['div','VS Code is not on this computer']);
  }}),
  {name:'File of another computer',world:remote(() => createDisk(SHOP,{'README.md':'# Far shop\n\nIt is on another computer.\n'})),async open(stage) {
    await openLink(stage,'README.md');
    await stage.see(['#docFiles .md','Far shop']);
  }},
  {name:'Other computer is gone',world:remote(() => ({answer() {throw new Error(GONE)}})),async open(stage) {
    await openLink(stage,'README.md');
    await stage.see(['div',GONE]);
  }},
  ...[['Menu of a web link','https://www.example.org/guide','Copy link'],['Menu of a mail address','mailto:ada@example.org','Copy address']].map(([name,address,row]) => ({name,world:withFiles({},answerLinks([address])),async open({pressRight,see}) {
    await pressRight(`#chat a[href="${address}"]`);
    await see(['.pop-row',row]);
  }})),
  {name:'Tree of a computer that is gone',world:remote(() => ({answer() {throw new Error(GONE)}})),async open(stage) {
    await openView(stage,'Files');
    await stage.see(note(GONE));
  }}
]};
