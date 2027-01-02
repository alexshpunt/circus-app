const {row,rested,menu,choose,act,insist,drag,LONG,busyDay} = require('sidebar'),{chat,project,newChat,minutesAgo} = require('world');
const DAY = ['Budget','Price import','Search of cakes','Landing page','Fonts','Bathroom tiles','Tax return'];
const list = (...items) => ({list:[newChat(),...items]});
const day = (name, open, more) => ({name,world:() => ({list:busyDay()}),async open(stage) {
  await rested(stage,'Payment retries',...DAY);
  await open(stage);
},...more});
const word = (name, states, words) => day(name,async stage => {
  act(stage,states);
  await stage.see(['.row .word',words]);
});
const seeWait = async ({see,hover}, words) => {
  await see('.row.s-waiting');
  await hover(row('Budget'));
  await see(['.agent-tip',words]);
};
const waits = (name, state, words) => day(name,async stage => {
  act(stage,{budget:state});
  await seeWait(stage,words);
});
const done = session => ({agent:'pi',session,time:minutesAgo(-1)});
const question = (name, action, state, words) => day(name,async stage => {
  act(stage,{budget:state});
  await stage.see(state === 'needs' ? ['.row .word','Needs you'] : '.row.s-working');
  await choose(stage,'Budget',action);
  await stage.see(['.confirm',words]);
});

module.exports = {place:'List of chats',states:[
  {name:'Only a new chat',world:{list:[newChat()],selected:'new'},open:({see}) => see(row('New chat'))},
  {name:'One chat',world:list(chat('retry','Payment retries')),open:({see}) => see(row('Payment retries'))},
  {name:'New chat with a draft behind another chat',world:() => ({list:busyDay(),selected:'new'}),async open({type,press,see}) {
    await type('#input','Plan the trip');
    await press(row('Payment retries'));
    await see(['.row:not(.current) .primary','New chat']);
  }},
  {name:'Question before a new chat is deleted',world:() => ({list:busyDay(),selected:'new'}),async open({type,hover,press,see}) {
    await type('#input','Plan the trip');
    await hover(row('New chat'));
    await press(['.row [data-action=park]','Delete New chat']);
    await see(['.confirm','You cannot restore']);
  }},
  {name:'Empty new chat next to one with a draft',world:() => ({list:busyDay(),selected:'new'}),async open({type,press,see}) {
    await type('#input','Plan the trip');
    await press(['.sidebar-head button','New chat']);
    await see(row('New chat 2'));
  }},
  day('Chats that rest',({see}) => see(row('Tax return'))),
  day('Chats of each condition',async stage => {
    act(stage,{budget:'needs',import:'works',search:'failed',landing:'silent'});
    await stage.see(['.row .word','Silent']);
    await stage.see(['.row .word','Failed']);
    await stage.see(['.row .word','Needs you']);
  },{world:() => ({list:busyDay(),host:{told:{done:[done('tax')]}}})}),
  day('Chat works',async stage => {act(stage,{budget:'works'});await stage.see('.row.s-working')}),
  waits('Chat waits for a build','waits','Waits for npm run build'),
  waits('Chat waits for two programs','waitsForTwo','Waits for 2 programs'),
  waits('Chat waits for a program without a name','waitsForUnknown','Waits for a program'),
  day('Chat told what it waits for',async stage => {stage.host.addEntry('budget','work',{event:'wait',reason:'The review of the release'});await seeWait(stage,'Waits: The review of the release')}),
  word('Chat needs you',{budget:'needs'},'Needs you'),
  day('Chat needs you in dark Circus',async stage => {
    act(stage,{budget:'needs'});
    await stage.see('[data-style=Circus][data-theme=ink]');
    await stage.see(['.row.s-needs:not(.current)','Budget']);
  },{stored:{'circus.themes':{current:{style:'Circus',mode:'Dark'}}}}),
  day('Each state of a chat in Terminal',async stage => {
    act(stage,{budget:'needs',import:'works',search:'failed',landing:'silent'});
    await stage.see('[data-style=Terminal]');
    await stage.see(['.row.s-needs','Budget']);
  },{stored:{'circus.themes':{current:{style:'Terminal',mode:'Dark'}}}}),
  {name:'New chat in Terminal',world:{selected:'new'},stored:{'circus.themes':{current:{style:'Terminal',mode:'Dark'}}},open:({see}) => see('.hello .terminal-face')},
  word('Chat failed',{budget:'failed'},'Failed'),
  word('Agent is silent for a long time',{import:'silent'},'Silent'),
  {name:'Finished and not read',world:() => ({list:busyDay(),host:{told:{done:[done('tax')]}}}),open:({see}) => see('.row.unread')},
  {name:'Chats asleep',world:() => ({list:busyDay().map(item => item.type === 'topic' && item.id !== 'new' ? {...item,awake:false} : item)}),open:({see}) => see('.row.asleep')},
  {name:'Chats are not connected yet',world:() => ({selected:'budget',list:busyDay(),host:{silent:{'session/resume':true}},talks:{}}),open:({see}) => see(row('Budget'))},
  {name:'Chats did not connect',world:() => ({selected:'budget',list:busyDay(),talks:{},host:{silent:{'session/resume':'The file of the session is damaged'}}}),open:({see,pause}) => see(row('Budget')).then(() => pause(500))},
  {name:'Very long names',world:() => list(project(LONG,[chat('retry',LONG),chat('budget','Supercalifragilisticexpialidocious'.repeat(3),'claude')]),chat('tiles',LONG,'codex')),
    async open(stage) {await insist(stage,{tiles:'needs'},['.row .word','Needs you'])}},
  {name:'Name in other alphabets',world:() => list(chat('retry','Платежи и повторы'),chat('budget','予算の計画','claude'),chat('tiles','ميزانية المتجر','codex'),chat('tax','🎂 Cake <b>orders</b> & more')),open:({see}) => see(row('Cake'))},
  {name:'Hundred chats',world:() => list(...Array.from({length:100},(_, n) => chat(n ? 'c' + n : 'retry','Order ' + (n + 1),['pi','claude','codex'][n % 3],{awake:false}))),open:({see}) => see(row('Order 100'))},
  {name:'Marks of all agents',world:() => list(...['pi','claude','codex','antigravity','opencode','cursor'].map((agent, n) => chat(n ? agent : 'retry','Chat of ' + agent,agent,{awake:false}))),open:({see}) => see(row('Chat of cursor'))},
  {name:'Chats with icons and colors',world:() => list(...['Slate','Violet','Blue','Teal','Olive','Amber','Coral','Rose','#13a4ff'].map((color, n) => chat(n ? color : 'retry','Chat in ' + color,'pi',{awake:false,appearance:{color,icon:['Star','Planet','Food','Heart','Home'][n]}}))),open:({see}) => see(row('Chat in Rose'))},
  day('Card under the pointer',async ({hover,see}) => {await hover(row('Budget'));await see('.agent-tip')}),
  day('Focus with the keyboard',({key}) => key('ArrowDown',row('Payment retries'))),
  day('Menu of a chat',stage => menu(stage,'Budget')),
  day('Menu of a chat that works',async stage => {act(stage,{budget:'works'});await stage.see('.row.s-working');await menu(stage,'Budget')}),
  {name:'Menu of a chat that sleeps',world:() => list(chat('retry','Payment retries'),chat('tiles','Bathroom tiles','codex',{awake:false,saved:{named:true}})),open:stage => menu(stage,'Bathroom tiles')},
  {name:'Menu of a chat with a color',world:() => list(chat('retry','Payment retries','pi',{appearance:{color:'Coral',icon:'Food'}})),open:stage => menu(stage,'Payment retries')},
  day('Chat gets another name',async stage => {await choose(stage,'Budget','Rename');await stage.see('.piece input')}),
  day('Chat gets another icon',async stage => {await choose(stage,'Budget','Change Icon');await stage.see('.piece')}),
  day('Address is copied',async stage => {await choose(stage,'Budget','Copy Address');await stage.see(['#toast','address'])}),
  day('Address is not there',async stage => {
    stage.page.answerCore = ({op}) => op === 'address' ? {error:'The terminal is gone'} : undefined;
    await choose(stage,'Budget','Copy Address');
    await stage.see(['#toast','Could not copy the address']);
  }),
  question('Question before a restart','Restart','works','still working'),
  question('Question before sleep','Sleep','works','still working'),
  ...['Restart','Sleep'].map(action => day(`Question before ${action.toLowerCase()} ends a build`,async stage => {
    act(stage,{budget:'waits'});
    await seeWait(stage,'Waits for npm run build');
    await choose(stage,'Budget',action);
    await stage.see(['.confirm','runs a terminal']);
  })),
  question('Question before the archive','Archive','needs','waits for your answer'),
  question('Question before the end of a chat at work','Delete','works','still working'),
  day('Question before a chat is deleted',async stage => {await choose(stage,'Budget','Delete');await stage.see(['.confirm','Delete'])}),
  day('Chat went to sleep',async stage => {await choose(stage,'Budget','Sleep');await stage.see('.row.asleep')}),
  day('Agent did not stop',async stage => {
    stage.page.silent = {'session/close':'The process does not answer'};
    await choose(stage,'Budget','Sleep');
    await stage.pause(800);
  }),
  day('Chat is being forked',async stage => {
    stage.page.silent = {'session/fork':true};
    await choose(stage,'Budget','Fork');
    await stage.see(row('Fork: Budget'));
  }),
  day('Fork failed',async stage => {
    stage.page.silent = {'session/fork':'The disk is full'};
    await choose(stage,'Budget','Fork');
    await stage.see(['#toast','did not fork']);
  }),
  day('Chat is hidden',async stage => {await choose(stage,'Tax return','Hide');await stage.see(row('Hidden'))}),
  {name:'Hidden chats are open',world:() => ({list:busyDay().map(item => item.name === 'Shop' ? {...item,children:item.children.map(one => one.id === 'budget' ? {...one,hidden:true} : one)} : item.id === 'tax' || item.name === 'Website' ? {...item,hidden:true} : item)}),
    async open({press,see}) {await press(row('Hidden'));await see(row('Budget'))}},
  {name:'One chat of a hidden project is shown again',world:() => ({list:busyDay().map(item => item.name === 'Website' ? {...item,hidden:true} : item)}),async open(stage) {
    await stage.press(row('Hidden'));
    await choose(stage,'Landing page','Show');
    await stage.see(row('Landing page'));
  }},
  {name:'Hidden chat becomes active',world:() => ({list:busyDay().map(item => item.id === 'tax' ? {...item,hidden:true} : item)}),
    async open(stage) {await stage.press(row('Hidden'));await stage.press(row('Tax return'));await stage.see(['#chat .turn','Where is it']);await stage.press(row('Payment retries'));await stage.pause(500);act(stage,{tax:'works'});await stage.see(['#toast','active and back in place'])}},
  day('Chat is dragged between others',stage => drag(stage,row('Budget'),row('Search of cakes'),.1).then(() => stage.see('.guide'))),
  day('Chat is dragged into a project',stage => drag(stage,row('Tax return'),row('Website')).then(() => stage.see('.inside'))),
  day('Chat is dragged over the conversation',stage => drag(stage,row('Tax return'),'#chat').then(() => stage.pause(200))),
  day('Chat was moved, with Undo',async stage => {(await drag(stage,row('Tax return'),row('Website')))(true);await stage.see(['#notice','Moved Tax return to Website'])}),
  day('Chat is moved with the keyboard',async ({key,see}) => {await key('Space',row('Tax return'));await key('ArrowUp');await see('.source')}),
  {name:'Narrow list',world:() => ({list:busyDay()}),async open({key,see}) {const edge = await see('#sidebarEdge');for (let n = 0; n < 12; n++) await key('ArrowLeft',edge)}},
  {name:'Wide list',world:() => ({list:busyDay()}),async open({key,see}) {const edge = await see('#sidebarEdge');for (let n = 0; n < 25; n++) await key('ArrowRight',edge)}},
  day('List is closed',async ({press,gone}) => {await press(['button','Hide sidebar']);await gone('#projects')}),
  day('List is closed and a chat needs you',async stage => {await stage.press(['button','Hide sidebar']);act(stage,{budget:'needs'});await stage.see('[data-waits]')}),
  {name:'Chat on another computer',world:w => ({selected:'far',disks:{'':w.createDisk(w.SHOP,w.files),studio:w.createDisk(w.SHOP,w.files)},talks:{...w.talks(),far:w.talks().tiles},...list(chat('far','Render of the cake','pi',{machine:'studio'}),chat('tiles','Bathroom tiles'))}),open:({see}) => see(row('Render of the cake'))},
  {name:'The other computer is gone',world:() => ({selected:'far',talks:{},...list(chat('far','Render of the cake','pi',{machine:'studio'}),chat('tiles','Bathroom tiles')),host:{answerCore({op,machine}) {
    if (machine !== 'studio') return;
    if (op === 'connect') window.fromApp({type:'agents',message:{op:'unavailable',machine,message:'studio does not answer'}});
    return new Promise(() => {});
  }}}),open:({see,pause}) => see(row('Render of the cake')).then(() => pause(800))}
]};
