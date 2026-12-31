// What an agent stored, as rows in its answer, and the pages of the memory in the less usual projects.
const {openView} = require('side-panel');
const {chat,project,newChat,minutesAgo} = require('world');
const by = {agent:'pi',session:'retry'},other = {agent:'claude',session:'gone'};
const CATALOGS = [{id:'c1',project:'project-Shop',name:'Payments',description:'How the shop charges and retries.'},{id:'c2',project:'project-Shop',name:'Prices',description:'What the bread costs, and why.'}];
const record = (number, name, summary, more) => ({id:'r' + number,number,version:number,from:by,added:minutesAgo(900),project:'project-Shop',catalog:'c1',name,kind:'fact',summary,text:'',is_deleted:false,date:'2026-12-29',...more});
const RETRIES = record(1,'Retries','Every retry uses the same order ID',{text:'A new ID charged a customer twice. See [[m2]].'}),KEYS = record(2,'Keys of the bank','The bank keeps a key for 24 hours',{from:other});
const step = (now, what, more) => ({number:now.number,version:now.version,time:minutesAgo(5),what,by,now,before:null,...more});
const memory = (records, steps, more) => ({memoryAnswer:{all:{catalogs:CATALOGS,records},steps,status:200},...more});

/** The row of a record in the answer. */
const note = (name, steps, {records = [RETRIES,KEYS],version = 1,host = memory(records,steps),last} = {}) => ({name:'Record in the answer: ' + name,world:{host:{...host,
  keptEntries:{retry:[{id:'n1',timestamp:minutesAgo(1),customType:'memory',data:{number:1,version}}]}}},async open(stage) {
  await stage.see('#chat .memory-note summary');
  // The chat draws its answers again after the start.
  await stage.pause(1000);
  await stage.press('#chat .memory-note summary');
  await stage.see('#chat .memory-note [open] .call-content');
  await last?.(stage);
}});
const old = {...RETRIES,summary:'Every retry uses a new ID'},moved = {...RETRIES,catalog:'c2'};
const row = name => ['#docMemory .tree-row,#docMemory .memory-row',name];
const page = (name, host, rows, world, last) => ({name:'Memory: ' + name,world:{host,...world},async open(stage) {
  await openView(stage,'Memory');
  // Only a wide panel shows a page next to the tree.
  if (['Shop','Clowns','Project 1 of this machine'].includes(rows[0])) {
    await stage.press('#expandPanel');
    await stage.pause(500);
  }
  for (const name of rows) await stage.press(row(name));
  await stage.see('#docMemory .memory-page');
  await last?.(stage);
}});
const both = memory([RETRIES,KEYS],[step(RETRIES,'added'),step(KEYS,'added',{by:other,time:minutesAgo(3000)})]);

/** The records of projects that are not around the chat. */
const of = id => {
  const host = memory([RETRIES,KEYS].map(record => ({...record,project:id})),[step(RETRIES,'added')]);
  host.memoryAnswer.all.catalogs = CATALOGS.map(catalog => ({...catalog,project:id}));
  return host;
};

module.exports = {place:'Memory, in the answer and in rare places',states:[
  note('added',[step(RETRIES,'added')]),
  note('corrected',[step(RETRIES,'corrected',{before:old})]),
  note('moved',[step(moved,'moved',{before:RETRIES})],{records:[moved,KEYS]}),
  note('deleted',[step({...RETRIES,is_deleted:true},'deleted',{before:RETRIES})],{records:[{...RETRIES,is_deleted:true},KEYS]}),
  note('taken back',[step({...RETRIES,version:9,is_deleted:true},'undone',{by:null}),step(RETRIES,'added')],{records:[{...RETRIES,version:9,is_deleted:true},KEYS]}),
  note('changed again later',[step({...RETRIES,version:9},'corrected',{by:other,before:old}),step(RETRIES,'added')],{records:[{...RETRIES,version:9},KEYS]}),
  note('Undo fails',[step(RETRIES,'added')],{async last({host,press,see}) {
    host.answerList = ({method}) => method !== 'GET' && {status:500,body:{error:'The disk is full.'}};
    await press(['#chat .memory-note button','Undo']);
    await see(['#chat .memory-note','The disk is full']);
  }}),
  page('records that link here',both,['Keys of the bank']),
  page('closed chat of a record',both,['Keys of the bank'],undefined,async stage => {
    await stage.press(['#docMemory .memory-page button','Added by a closed chat']);
    await stage.hold(['#toast','This chat is closed']);
  }),
  page('project without a record',{memoryAnswer:{all:{catalogs:[],records:[]},steps:[],status:200}},['Shop']),
  page('nothing stored yet',memory([],[]),['Recent changes']),
  page('private project',both,['Shop'],{list:[newChat(),project('Shop',[chat('retry','Payment retries')],{private:true})]}),
  page('clowns in no project',of('clowns'),['Clowns'],{list:[newChat(),chat('mail','Post clown','pi',{clown:'mail'})],selected:'mail'}),
  page('project of another machine',of('project-Far'),['Project 1 of this machine'],{list:[newChat(),chat('far','Far shop','pi',{machine:'workstation'})],selected:'far',talks:{far:[]}}),
  page('clowns of another machine',of('clowns'),['Clowns'],{list:[newChat(),chat('far','Far shop','pi',{machine:'workstation'})],selected:'far',talks:{far:[]}}),
  note('its project is not around the chat',[step(RETRIES,'added')],{host:of('project-Gone'),last:async stage => {
    await stage.press(['#chat .memory-note button','Show in Memory']);
    await stage.see(['#docMemory .memory-page','Another project']);
  }}),
  page('user deleted a record',memory([RETRIES,{...KEYS,is_deleted:true}],[step({...KEYS,is_deleted:true},'deleted',{by:null})]),['Recent changes','Keys of the bank'])
]};
