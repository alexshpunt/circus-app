const SETTINGS = {summaries:{enabled:false,prompt:null,agents:{}},extensions_off:[]};
/** An extension of the computer. body: its script, with `circus`. half: the script of its half in the window. */
const extension = (name, title, body, half) => {
  const script = text => 'data:text/javascript,' + encodeURIComponent(`export default circus => {${text}\n}\n//# sourceURL=/extensions/${name}/index.js`);
  return {name,title,scripts:[script(body)],...(half && {window:script(half)})};
};
/** One that fails: it writes the error to the console of its window, and here that is right. */
const QUIET = 'console.error = () => {};';
const broken = (name, title, body, half) => extension(name,title,QUIET + body,half && QUIET + half);
const withOne = (...values) => ({extensions:[extension(...values)]});
const answer = text => ({said}) => ({talks:{retry:[said(5,true,'What do the prices look like?'),said(4,false,text)]}});
const both = (one, other) => usual => ({...one(usual),...other});
const BLOCK = '```prices\nBread 3.20\nCake 18.00\n```';
const PRICES = "circus.addBlock('prices',(box,{source}) => {box.innerHTML = circus.kit.row({name:source.split('\\n')[0],icon:'star',facts:source.split('\\n').length + ' prices'})});";

/** Each window of the page has a console of its own, also those of the chats that nobody sees. */
const muted = new WeakSet();
const mute = view => {
  if (!muted.has(view)) for (const type of ['error','unhandledrejection']) view.addEventListener(type,event => event.preventDefault());
  muted.add(view);
  view.console.error = () => {};
  for (const {contentWindow} of view.document.querySelectorAll('iframe')) if (contentWindow?.document) mute(contentWindow);
};
/** Also the windows that open later. The timer ends with the page of the state. */
const quiet = ({host}) => {
  mute(host);
  setInterval(() => mute(host),5);
};
/** The extensions come when the chat is there already. An extension that fails writes its error to the console, which is right here. */
const failing = (name, extensions, sees, open) => ({name,async open(stage) {
  await stage.see('#chat .turn');
  quiet(stage);
  stage.host.told = {extensions};
  stage.host.playApp({op:'join'});
  await open?.(stage);
  for (const text of [sees].flat()) await stage.see(['.extension-error',text]);
}});
const status = ({host}, key, text) => host.ask('retry',{method:'_app.circus/status',params:{sessionId:'retry',key,text}});
const widget = ({host}, key, ...lines) => host.ask('retry',{method:'_app.circus/widget',params:{sessionId:'retry',key,lines:lines.length ? lines : null,placement:'aboveEditor'}});
const LINES = {usage:'week 42% · small 18%',budget:'63% left, new in 2 days',search:'Web search: 2 running',screen:'Screen: on',goal:'Goal finished: one list for all that waits in the chat',notes:'12 notes',tests:'Tests: 214 passed, 2 failed',deploy:'Deploy to the shop at 18:00'};
const lines = (name, own, open) => ({name,async open(stage) {
  for (const [key,text] of Object.entries(own)) status(stage,key,text);
  await stage.see('.extension-status button');
  await open?.(stage);
}});
const widgets = (name, own, open) => ({name,async open(stage) {
  for (const [key,text] of Object.entries(own)) widget(stage,key,...text);
  await stage.see('.extension-widget');
  await open?.(stage);
}});
const FOUND = {notes:['Notes · 2 found','  0.850  notes/lamp','  0.791  notes/road']};

module.exports = {place:'Extensions',states:[
  lines('One line',{usage:LINES.usage}),
  lines('More lines than the row has room for',LINES),
  lines('Very long line',{usage:'The week of the shop is almost over and the budget too. '.repeat(6)}),
  lines('Menu of the lines',LINES,({press}) => press('.extension-status .more')),
  lines('Lines are hidden',LINES,async ({press,find}) => {
    await press('.extension-status .more');
    for (const input of find('.extension-lines input').slice(0,3)) input.click();
  }),
  lines('All lines are hidden',{usage:LINES.usage,budget:LINES.budget},async ({press,find,key}) => {
    await press('.extension-status .more');
    for (const input of find('.extension-lines input')) input.click();
    await key('Escape');
  }),
  widgets('Block above the message field',FOUND),
  widgets('Block was hidden',FOUND,async ({press,hold}) => {
    await press('.extension-widget button[aria-label*=ide],.extension-widget button[title*=ide]');
    await hold(['.toast,#toast','brings it back']);
  }),
  widgets('Block is folded',FOUND,({press}) => press('.extension-widget summary')),
  widgets('Several blocks',{...FOUND,plan:['Plan · 1 of 3','  ✓ Read the payment','  → Test a retry','    Update the docs']}),
  widgets('Very long block',{log:['Log of the shop',...Array.from({length:40},(_, at) => `  ${at + 1}  order ${1000 + at} is paid ${at % 7 ? '' : 'and the address of the customer is very long, so that this line has no room '.repeat(2)}`)]}),
  widgets('Block with lines below it',FOUND,async stage => {
    for (const [key,text] of Object.entries(LINES)) status(stage,key,text);
    await stage.see('.extension-status button');
  }),
  {name:'View at the end of the chat',world:withOne('cart','Cart',"circus.addView('end-of-chat',box => {box.innerHTML = circus.kit.row({name:'3 orders wait',icon:'star',facts:'since 9:00'})});"),open:({see}) => see(['.extension-view','3 orders wait'])},
  {name:'Block of an extension in the answer',world:both(answer('Here they are:\n\n' + BLOCK),withOne('prices','Prices',PRICES)),open:({see}) => see(['.reply-block','2 prices'])},
  {name:'Block without its extension',about:'The extension is off or gone, so the source shows.',world:both(answer('Here they are:\n\n' + BLOCK),{}),open:({see}) => see(['#chat','Cake 18.00'])},
  {name:'Buttons of an extension below the messages',world:withOne('stars','Stars',"circus.addMessageFooter((box,{isUser}) => {if (!isUser) box.innerHTML = '<button class=\"minibtn\" title=\"Keep this answer\">Keep</button>'});"),async open({see,hover}) {
    await hover('#chat .turn');
    await see('.message-footer button');
  }},
  {name:'Tab of an extension',world:withOne('stock','Stock',"const tab = circus.addTab({name:'Stock',icon:'star',open() {tab.box.innerHTML = '<div style=\"padding:16px\"><h2>Stock</h2><p>12 loaves, 3 cakes</p></div>';tab.open()}});tab.box.innerHTML = '<div style=\"padding:16px\"><h2>Stock</h2><p>12 loaves, 3 cakes</p></div>';tab.open();"),open:({see}) => see(['.review-frame','12 loaves'])},
  {name:'Page of an extension in the settings',world:withOne('stock','Stock',"const box = document.createElement('div');box.innerHTML = '<h2>Stock</h2><p>Circus tells when bread runs out.</p>';circus.addSettings({name:'Stock',icon:'Star',box,paint() {}});"),async open({key,press,see}) {
    await key('Control+,');
    await press(['#sections button','Stock']);
    await see(['.settings-page','runs out']);
  }},
  {name:'Button of an extension in the message field',world:withOne('dates','Dates',"circus.message.addButton({icon:'clock',title:'Add a date',press(button) {circus.kit.menu({anchor:button,items:[{name:'Today'},{name:'Tomorrow'}]})}});"),open:({press}) => press(['button','Add a date'])},
  failing('Extension does not start',[broken('stock','Stock',"throw new Error('No table with the name stock.')")],'No table with the name stock.'),
  failing('Extension has a file that is not there',[{name:'stock',title:'Stock',scripts:[],problem:'The file index.js is not in the package.'}],'The file index.js is not in the package.'),
  failing('Extension is made for a newer Circus',[broken('stock','Stock',"circus.addHologram({})")],'addHologram'),
  failing('Two extensions want the same block',[broken('prices','Prices',PRICES),broken('stock','Stock',PRICES)],'already draws blocks'),
  failing('Several extensions failed',[broken('stock','Stock',"throw new Error('No table with the name stock.')"),broken('long','An extension with a very long name that somebody wrote for the shop in the old town',"throw new Error('Connection to the database of the shop failed. '.repeat(8))")],['No table','Connection to the database']),
  failing('Half of an extension in the window failed',[broken('stock','Stock',"circus.fromWindow(() => {})","throw new Error('The window has no stock.')")],[]),
  failing('Extension failed and its text goes to the message',[broken('stock','Stock',"circus.addView('end-of-chat',box => {box.innerHTML = '<textarea name=\"order\" aria-label=\"Order\"></textarea><button>Order</button>';box.querySelector('button').onclick = () => {throw new Error('The order did not go out.')}})")],[],async ({type,press,see}) => {
    await type('.extension-view textarea','20 loaves for Friday');
    await press(['.extension-view button','Order']);
    await see(['.extension-error','The order did not go out.']);
    await see('#composer .ProseMirror:not(:has(.is-empty)),#input');
  }),
  {name:'Extension is off',world:{host:{keptSettings:{...SETTINGS,extensions_off:['stock']}},...withOne('stock','Stock',"circus.addView('end-of-chat',box => {box.textContent = '3 orders wait'});")},async open({key,press,see}) {
    await key('Control+,');
    await press(['#sections button','Extensions']);
    (await see(['.settings-extensions label','Stock'])).scrollIntoView({block:'center'});
  }}
]};
module.exports.parts = {extension,failing,quiet};
