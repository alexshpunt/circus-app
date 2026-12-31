const {row,choose,LONG} = require('sidebar'),{chat,project,newChat} = require('world');
const NEVER = new Promise(() => {}),SITE = '/home/ada/shop';
/** The project works on another computer. Windows cannot show its folders, so Circus has a dialog of its own. */
const far = (host, files) => w => ({list:[newChat(),chat('retry','Payment retries'),project('Website',[],{lastLaunch:{machine:'studio',folder:SITE}})],
  disks:{'':w.createDisk(w.SHOP,w.files),studio:w.createDisk(SITE,files ?? {'photos/cake.jpg':'','src/page.js':'','tests/page.test.js':'','.git/config':'','README.md':''})},host});
/** told(path): the answer of the other computer for a folder, or nothing. */
const look = told => ({answerCore:({op,machine,file}) => op === 'file' && machine === 'studio' ? told(file) : undefined});
const dialog = (name, world, last) => ({name,world,async open(stage) {
  await choose(stage,'Website','Set Default Folder');
  await stage.press(['.folder-menu.show button','Choose Folder…']);
  await stage.see('.folder-dialog[open]');
  await last?.(stage);
}});
const FIELD = '.folder-dialog input',note = words => ({see}) => see(['.folder-dialog p',words]);
const wrong = async ({see,type,press}) => {
  await see(['.folder-list button','src']);
  await type(FIELD,SITE + '/zebra');
  await press(['.folder-dialog button','Choose']);
};
const menu = (name, recent, change) => ({name,world() {
  localStorage.setItem('circus.recent-folders',JSON.stringify({'laptop-wsl':recent}));
  return {list:[newChat(),chat('retry','Payment retries'),project('Website',[],change)]};
},async open(stage) {
  await choose(stage,'Website','Set Default Folder');
  await stage.see('.folder-menu.show');
}});

module.exports = {place:'Choice of a folder',states:[
  menu('Last folders',['~/shop','~/website','~/photos/cakes','/srv/data','~']),
  menu('Chosen folder is not in the last ones',['~/website'],{path:'/home/ada/old/website'}),
  menu('Very long paths',['/home/ada/' + 'customers/bakery-with-a-very-long-name/'.repeat(4) + 'website','~/' + LONG.replace(/[?,/]/g,'')]),
  {name:'Folder of a new chat',world:{selected:'new'},open:({press}) => press(['button','~'])},
  dialog('Folders on another computer',far(),({see}) => see(['.folder-list button','photos'])),
  dialog('Folder is chosen with the keyboard',far(),async ({see,key}) => {await see(['.folder-list button','photos']);await key('ArrowDown',FIELD);await key('ArrowDown')}),
  dialog('Search for a folder',far(),async ({see,type,pause}) => {await see(['.folder-list button','photos']);await type(FIELD,SITE + '/s');await pause(200)}),
  dialog('Hidden folders',far(),async ({see,type}) => {await see(['.folder-list button','photos']);await type(FIELD,SITE + '/.');await see(['.folder-list button','.git'])}),
  dialog('No folder has this name',far(),async ({see,type}) => {await see(['.folder-list button','photos']);await type(FIELD,SITE + '/zebra');await see(['.folder-dialog p','No folder here has this name'])}),
  dialog('No folders in the folder',far(undefined,{'README.md':''}),note('No folders here')),
  dialog('Hundred folders',far(undefined,Object.fromEntries(Array.from({length:100},(_, n) => ['order-' + (n + 1) + '/a.txt','']))),({see}) => see(['.folder-list button','order-1'])),
  dialog('Very long name of a folder',far(undefined,{['customers-'.repeat(20) + '/a.txt']:''}),({see}) => see('.folder-list button')),
  dialog('Folder loads',far(look(() => NEVER)),note('Loading…')),
  dialog('No such folder',far(look(() => ({result:null}))),note('There is no such folder')),
  dialog('Folder was not read',far(look(() => ({error:'studio does not answer'}))),({see}) => see(['.folder-list button','Try again'])),
  dialog('Chosen folder is looked for',far(look(({path}) => path.includes('zebra') ? NEVER : undefined)),async stage => {await wrong(stage);await stage.see(['.folder-dialog button','Looking…'])}),
  dialog('Chosen folder is not there',far(),async stage => {await wrong(stage);await stage.see(['.folder-dialog .error','There is no such folder on'])}),
  dialog('Chosen folder was not read',far(look(({path}) => path.includes('zebra') ? {error:'You may not read this folder'} : undefined)),async stage => {await wrong(stage);await stage.see(['.folder-dialog .error','You may not read'])})
]};
