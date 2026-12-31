const {said,text} = require('world');
const GIF = 'data:image/gif;base64,R0lGODlhAQABAPABAPOZpAAAACwAAAAAAQABAAACAkQBADs=';
const PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300"><rect width="480" height="300" fill="#e8eef9"/><path d="M40 240 L160 120 L280 180 L440 60" fill="none" stroke="#4678c8" stroke-width="10"/></svg>';
/** The user drops these files on the chat: [name, type, text or bytes]. */
async function drop({see}, files, place = '#composer') {
  const target = await see(place),view = target.ownerDocument.defaultView,data = new view.DataTransfer();
  for (const [name,type,content] of files) data.items.add(new view.File([content],name,{type}));
  for (const type of ['dragenter','dragover','drop']) target.dispatchEvent(new view.DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:data}));
  await see('.attachment-shelf .thumbnail');
}
const picture = name => [name,'image/svg+xml',PICTURE];
const attached = (name, files, last, more) => ({name,...more,async open(stage) {
  await drop(stage,files);
  await last?.(stage);
}});
/** `hc gifs` answers with this. */
const gifs = (name, answer, last) => ({name,world:{host:{runCommand:([command,...words]) => command === 'gifs' ? answer(words) : {error:'Circus Core is too old for this.'}}},async open(stage) {
  await stage.press(['#composer button','Emoji']);
  await stage.press(['.emoji-picker [role=tab]','GIFs']);
  await last(stage);
}});
const found = words => ({hasKey:true,hasMore:false,items:words.includes('nothing') ? [] : Array.from({length:12},(_, index) => ({id:'g' + index,title:'Dancing baker ' + index,width:150,height:90 + index % 3 * 30,preview:GIF,url:GIF}))});
const emoji = (name, last) => ({name,async open(stage) {
  await stage.press(['#composer button','Emoji']);
  await stage.see('.emoji-picker');
  await last(stage);
}});
const reaction = (message, from, sign) => ({customType:'emoji-reaction',id:message + from,timestamp:new Date().toISOString(),data:{message,from,emoji:sign}});
const reacted = (name, ...entries) => ({name,world:{host:{keptEntries:{retry:entries}}},open:({see}) => see('#chat .reaction')});
const suggests = (name, texts, last, more) => ({name,...more,async open(stage) {
  stage.host.tell('retry',{sessionUpdate:'prompt_suggestions_update',suggestions:texts.map(words => ({prompt:text(words)}))});
  await stage.see('.suggestions button');
  await last?.(stage);
}});
const offers = (name, words, last) => ({name,about:'An extension of the agent wrote it.',async open(stage) {
  await stage.type('#input','Please also look at the narrow window');
  stage.host.ask('retry',{method:'_app.circus/draft',params:{sessionId:'retry',text:words}});
  await stage.see('[aria-label="Text from an extension"]');
  await last?.(stage);
}});
/** The agent can go back before the message, and a new chat can go on after the answer. */
async function markPlaces({host,see}) {
  host.tell('retry',{sessionUpdate:'cursor_update',cursorId:'c0',anchor:{type:'user_message',messageId:'m0',position:'before'},capabilities:{rewind:{},fork:{}}});
  host.tell('retry',{sessionUpdate:'cursor_update',cursorId:'c1',anchor:{type:'agent_message',messageId:'m1',position:'after'},capabilities:{fork:{}}});
  await see('#chat [data-edit]:not([aria-disabled=true]):not(:disabled)');
}
const edits = (name, last, more) => ({name,...more,async open(stage) {
  await markPlaces(stage);
  await stage.press('#chat [data-edit]');
  await stage.see('.message-edit textarea');
  await last?.(stage);
}});
const LONG = 'Check each order of the last week and tell me which one was paid twice.';

module.exports = {place:'Files, emoji and offers',states:[
  attached('Picture is attached',[picture('chart.svg')]),
  attached('Files of all kinds are attached',[picture('chart.svg'),['plan.md','text/markdown','# Plan'],['orders 2026-12 (2).zip','application/zip',new Uint8Array(90_000)],['bell.wav','audio/wav',require('sound').tone()]],({type}) => type('#input','Look at these')),
  attached('More files than fit',Array.from({length:14},(_, index) => index % 2 ? ['a-long-name-of-a-file-' + index + '.csv','text/csv','a,b'] : picture(index + '.svg'))),
  attached('Attached picture is open',[picture('chart.svg'),picture('second.svg')],({press}) => press('.attachment-shelf .open-image')),
  attached('Attached picture and its menu',[picture('chart.svg')],({pressRight}) => pressRight('.attachment-shelf .thumbnail img')),
  attached('Files of a new chat',[picture('chart.svg'),['plan.md','text/markdown','# Plan']],undefined,{world:{selected:'new'}}),
  attached('Attached files in a narrow window',[picture('chart.svg'),['plan.md','text/markdown','# Plan'],picture('second.svg')],undefined,{width:420}),
  {name:'File did not reach the computer',world:({createDisk,SHOP,files}) => {
    const disk = createDisk(SHOP,files);
    disk.refuseFiles('There is no space left on the device');
    return {disks:{'':disk}};
  },async open(stage) {
    await drop(stage,[['plan.md','text/markdown','# Plan']]);
    await stage.type('#input','Read this');
    await stage.key('Enter','#input');
    await stage.see(['div','no space left']);
  }},
  {name:'File is held over the chat',async open({see}) {
    const target = await see('#chat'),view = target.ownerDocument.defaultView,data = new view.DataTransfer();
    data.items.add(new view.File(['# Plan'],'plan.md',{type:'text/markdown'}));
    for (const type of ['dragenter','dragover']) target.dispatchEvent(new view.DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:data}));
  }},

  emoji('Search for an emoji',({type}) => type('.emoji-picker input','cake')),
  emoji('No emoji has these words',({type}) => type('.emoji-picker input','qqqq')),
  emoji('Favorite emoji',async ({pressRight,see}) => {
    await pressRight('.emoji-picker [data-sign]');
    await see('.emoji-picker [data-name=Favorites]');
  }),
  gifs('GIFs need a key',() => ({needsKey:true,problem:'',hasKey:false}),({see}) => see('.emoji-picker .gif-key')),
  gifs('Key for the GIFs is wrong',() => ({needsKey:true,problem:'KLIPY does not know this key.',hasKey:false}),({see}) => see(['.emoji-picker','does not know this key'])),
  gifs('GIFs load',() => new Promise(() => {}),({pause}) => pause(500)),
  gifs('GIFs',found,({see}) => see('.emoji-picker .gif-tile')),
  gifs('No GIF has these words',found,async ({type,see}) => {
    await see('.emoji-picker .gif-tile');
    await type('.emoji-picker input','nothing');
    await see(['.emoji-picker','No GIFs for']);
  }),
  gifs('GIFs did not load',() => ({error:'KLIPY does not answer.'}),({see}) => see(['.emoji-picker','KLIPY does not answer.'])),
  reacted('Reactions of the user and the agent',reaction('m0','agent','🎉'),reaction('m1','user','🚀')),
  {...reacted('Reaction of the agent and its tooltip',reaction('m0','agent','👍')),async open({hover,see}) {
    await hover('#chat .reaction');
    await see(['div','The agent reacted with']);
  }},
  {name:'Choice of a reaction',async open({press,see}) {
    await press(['#chat button','React']);
    await see('.emoji-picker');
  }},

  suggests('Agent suggests the next message',['Run the tests','Look at the bank','Show me [the payment](src/pay.js)']),
  suggests('Agent suggests a very long message',[LONG.repeat(3),'Stop here']),
  suggests('Many suggestions',Array.from({length:14},(_, index) => 'Look at part ' + (index + 1) + ' of the shop')),
  suggests('Suggestion is in the message field',['Run the tests','Look at the bank'],({press}) => press(['.suggestions button','Run the tests'])),
  suggests('Suggestions in a narrow window',['Run the tests','Look at the bank',LONG.repeat(2)],undefined,{width:420}),
  offers('Offered text waits next to a draft','Continue with the plan in docs/plan.md, from step 4'),
  offers('Offered text is long',Array(12).fill(LONG).join('\n')),
  {name:'Offered text is in the empty field',async open({host,until,find}) {
    host.ask('retry',{method:'_app.circus/draft',params:{sessionId:'retry',text:'Continue with the plan in docs/plan.md, from step 4'}});
    await until(() => find('#input')[0]?.value,'the text in the field');
  }},

  edits('Sent message is edited'),
  edits('Long message is edited',undefined,{world:{talks:{retry:[said(5,true,Array(30).fill(LONG).join('\n')),said(4,false,'None.')]}}}),
  edits('Edited message did not go',async ({type,key,see}) => {
    await type('.message-edit textarea','How can we avoid it?');
    await key('Enter','.message-edit textarea');
    await see(['div','The session has moved on']);
  },{world:{host:{silent:{'session/rewind':'The session has moved on'}}}}),
  edits('Edited message is on its way',async ({type,key,pause}) => {
    await type('.message-edit textarea','How can we avoid it?');
    await key('Enter','.message-edit textarea');
    await pause(400);
  },{world:{host:{silent:{'session/rewind':true}}}}),
  {name:'New chat goes on from an answer',about:'It shows the part of the old chat. The first message makes the new one.',async open(stage) {
    await markPlaces(stage);
    await stage.press('#chat [data-fork]');
    await stage.see('#input');
  }},
  {name:'New chat from an answer did not start',world:{host:{silent:{'session/fork':'The session is gone'}}},async open(stage) {
    await markPlaces(stage);
    await stage.press('#chat [data-fork]');
    await stage.pause(800);
    await stage.type('#input','And with a card?');
    await stage.key('Enter','#input');
    await stage.see(['div','The session is gone']);
  }}
]};
