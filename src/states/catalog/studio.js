// Creative Studio: the page with the works of all projects, a chat that works in it, and a work in Files.
const {fileState} = require('side-panel');
const press = (...places) => async stage => {for (const place of places) await stage.press(place)};
const then = (...steps) => async stage => {for (const step of steps) await step(stage)};
const sees = (...place) => ({see}) => see(place);
const SHOP = '/home/ada/shop',AT = '~/shop/art';
const PICTURES = {anim:['#e9b872','<circle cx="160" cy="110" r="44" fill="#b8651b"/><path d="M60 110H116M204 110h56" stroke="#6b3a12" stroke-width="8"/>'],
  '3d':['#cfe0e8','<path d="M160 40l80 40v80l-80 40-80-40V80z" fill="#4a7f99"/><path d="M160 120l80-40M160 120v80M160 120L80 80" stroke="#fff" stroke-width="4"/>'],
  '2d':['#f3e2c4','<path d="M40 190l70-90 50 60 40-40 80 70z" fill="#5d8a55"/><circle cx="240" cy="60" r="22" fill="#d98b2b"/>'],
  sound:['#ece6f3','<path d="M40 110v0M70 80v60M100 50v120M130 90v40M160 40v140M190 80v60M220 60v100M250 95v30M280 108v4" stroke="#6a4c93" stroke-width="12" stroke-linecap="round"/>']};
const drawn = tool => '<body style="margin:0;height:100vh;display:grid;place-items:center;background:' + (PICTURES[tool] ?? PICTURES.anim)[0] + '"><svg viewBox="0 0 320 220" width="70%">' + (PICTURES[tool] ?? PICTURES.anim)[1] + '</svg>';

const thing = (tool, name, folders = [], more) => {
  const path = AT + folders.map(folder => '/' + folder).join('') + '/' + name.toLowerCase().replaceAll(' ','-') + '.js';
  return {tool,name,path,files:[path],folder:AT,folders:folders.map((_, n) => AT + '/' + folders.slice(0,n + 1).join('/')),changed:Date.now() - 60_000,...more};
};
const FEW = [thing('anim','Walk of the clown',['clowns']),thing('anim','Jump',['clowns']),thing('3d','Oven'),thing('2d','Shop at noon'),thing('sound','Door bell')];
const LONG = 'Bread that rises in the oven while the baker looks at the clock and the cat sleeps next to it';
const works = (files, more) => ({home:'/home/ada',places:{[SHOP]:'~/shop'},projects:{[SHOP]:AT},files,isComplete:true,...more});

/**
 * given: {files: the works, or nothing and the list never comes, listFails, viewer: why it does not start, or 'silent', list, talks}.
 * The list and the viewers are servers. Here the address of the list has its answer, and a picture in the frame stands in for a viewer.
 */
const world = ({files = FEW,isReading,listFails,viewer,more} = {}) => tools => ({host:{
  answerCore({op,server}) {
    if (op === 'close_server') return {result:{}};
    if (op !== 'open_server') return;
    if (server === 'assets') return listFails ? {error:listFails} : {result:'data:text/event-stream,' + encodeURIComponent(isReading ? ': wait\n\n' : 'data: ' + JSON.stringify(works(files)) + '\n\n')};
    return viewer && viewer !== 'silent' ? {error:viewer} : {result:'https://viewer.example'};
  },...more?.fails && {fails:more.fails}
},...typeof more === 'function' ? more(tools) : more?.fails ? {} : more});
/** The frame of a work shows its picture in place of the server. marks: the places of its comments. */
async function showWork({see,until,find}, tool, isSilent) {
  const frame = await see('.studio-stage iframe'),view = frame.ownerDocument.defaultView;
  // The view hears the viewer only after it knows its address.
  const hasAddress = frame.hasAttribute('src') || new Promise(done => Object.defineProperty(frame,'src',{set:done,configurable:true}));
  frame.removeAttribute('src');
  const loaded = new Promise(done => {frame.onload = done});
  frame.srcdoc = isSilent ? '<p>' : drawn(tool);
  await loaded;
  await hasAddress;
  if (isSilent) return;
  const hear = data => view.dispatchEvent(new view.MessageEvent('message',{source:frame.contentWindow,origin:'https://viewer.example',data:{annotations:1,...data}}));
  frame.contentWindow.postMessage = message => {
    if (message.type === 'follow') setTimeout(() => hear({type:'moved',bounds:{left:80,top:60,right:300,bottom:260},spots:Object.fromEntries(message.marks.map(({id,place}) => [id,place.at]))}));
  };
  hear({type:'ready'});
  return at => hear({type:'click',place:{name:'Wheel',words:'the wheel at 0.4 s',at}});
}
const openPage = async stage => {
  await stage.press(['button','Creative Studio']);
  await stage.see('.studio-page');
};
const asset = name => ['.row .primary',name];
const page = (name, open, given) => ({name,world:world(given),async open(stage) {
  await openPage(stage);
  if (!given?.isReading && !given?.listFails && given?.files?.length !== 0) await stage.see('.row .primary');
  await open?.(stage);
}});
/** A work on the page. */
const shown = (name, open, given, [title,tool] = ['Oven','3d']) => page(name,async stage => {
  await stage.press(asset(title));
  await open(stage,given?.viewer ? undefined : await showWork(stage,tool));
},given);
const comment = async ({see,type,press}, click) => {
  click({x:210,y:120});
  await press('.review-thread button');
  await see('.review-thread textarea');
  await type('.review-thread textarea','Make it bigger');
};
const waits = async (stage, click) => {
  await comment(stage,click);
  await stage.press(['.review-thread button','Add annotation']);
  await stage.see(['.studio-send','Send 1 comment']);
};
/** The chat works in the studio. */
const inChat = (name, open, given) => ({name:'Chat in the studio: ' + name,world:world(given),async open(stage) {
  await stage.see(['button','Creative Studio']);
  await stage.pause(500);
  await stage.pressRight(['.row .primary','Payment retries']);
  await stage.press(['.sidebar-menu.show button','Work in Creative Studio']);
  await open(stage);
}});

const inFiles = fileState('Work is open in Files','art/oven.js','export const oven = {color:"blue"};\n',{sees:'.studio-stage iframe',last:stage => showWork(stage,'3d')});

module.exports = {place:'Creative Studio',states:[
  page('No works yet',sees('.empty,.card-empty,#found','There are no assets'),{files:[]}),
  page('Works are searched',sees('.empty,.card-empty,#found','Looking for the assets'),{isReading:true}),
  page('Works did not come',sees('.empty,.card-empty,#found','did not come'),{listFails:'The disk is full.'}),
  page('Works of a project',({see}) => see(asset('Oven'))),
  page('Folder is unfolded',press(asset('clowns'))),
  page('Many works with very long names',({see}) => see(asset(LONG)),{files:[thing('anim',LONG),...Array.from({length:40},(_, n) => thing(['anim','3d','2d','sound'][n % 4],'Bread ' + (n + 1)))]}),
  page('Filter finds a work',async ({type,see}) => {await type('input[placeholder="Filter assets…"]','oven');await see(asset('Oven'))}),
  page('Filter finds nothing',async ({type,pause}) => {await type('input[placeholder="Filter assets…"]','zebra');await pause(300)}),
  shown('3D model is open',() => {}),
  shown('Animation is open',() => {},{files:[thing('anim','Walk of the clown'),...FEW.slice(2)]},['Walk of the clown','anim']),
  shown('Picture is open',() => {},undefined,['Shop at noon','2d']),
  shown('Sound is open',() => {},undefined,['Door bell','sound']),
  shown('Several works are open',async stage => {
    await stage.press(asset('Shop at noon'));
    await showWork(stage,'2d');
  }),
  shown('Viewer did not start',sees('.studio-stage .card-empty','did not start'),{viewer:'Node.js is missing.'}),
  shown('Viewer does not answer',async stage => {
    await showWork(stage,'3d',true);
    await stage.see(['.studio-stage .card-empty','does not answer']);
  },{viewer:'silent'}),
  shown('Choice of the chat for a work',press(['.studio-work','Work in a chat'])),
  shown('Place of a work is marked',async ({see}, click) => {click({x:210,y:120});await see('.review-thread button')}),
  shown('Comment on a work is written',comment),
  shown('Comment waits for the chat',waits),
  shown('Comment is sent',async (stage, click) => {
    await waits(stage,click);
    await stage.press(['.studio-send','Send 1 comment']);
    await stage.press(['.pop-row','Payment retries']);
    await stage.see(['.studio-send','Sent to']);
  }),
  shown('Comment was not sent',async (stage, click) => {
    await waits(stage,click);
    await stage.press(['.studio-send','Send 1 comment']);
    await stage.press(['.pop-row','Payment retries']);
    await stage.see(['.studio-send','Not sent. Try again']);
  },{more:{fails:'The agent is gone'}}),
  {...inFiles,world(tools) {
    const own = typeof inFiles.world === 'function' ? inFiles.world(tools) : inFiles.world;
    return {...own,host:{...own.host,...world()(tools).host}};
  }},
  inChat('a work is open',stage => showWork(stage,'anim')),
  inChat('menu of the chat',async stage => {
    await showWork(stage,'anim');
    await stage.press('#chatOptions');
  })
]};
