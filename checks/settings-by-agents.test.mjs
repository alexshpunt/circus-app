// `circus settings`: the list of what an agent can change, and the command with stand-ins of Circus Core and of a window.
import assert from 'node:assert/strict';
import {beforeEach,test} from 'node:test';
import {load} from './load-modules.mjs';
import addCommands from '../src/built-in/settings/core.ts';

const {createCatalogue,ownSettings} = load('settings/catalogue');

function createWindow() {
  const kept = {archive:true,helpers:'line',projects:'line',figure:'on',notifies:true,sounds:true,finished:false,asks:{},width:{alone:'wide',beside:'narrow'},off:[],painted:0};
  let host = {summaries:{enabled:false,part_size:10,agents:{}},provider_limits:true,agents_read:'all'};
  const catalogue = createCatalogue({changed() {kept.painted++},own:() => ownSettings({
    sidebar:{canNotify:() => true,notifies:() => kept.notifies,setNotifies(value) {kept.notifies = value},sounds:() => kept.sounds,setSounds(value) {kept.sounds = value},tellsFinished:() => kept.finished,setTellsFinished(value) {kept.finished = value},
      keepsClosed:() => kept.archive,setKeepsClosed(value) {kept.archive = value},helperLook:() => kept.helpers,setHelperLook(value) {kept.helpers = value},
      clownFigure:() => kept.figure,setClownFigure(value) {kept.figure = value},projectLook:() => kept.projects,setProjectLook(value) {kept.projects = value},asks:key => kept.asks[key] ?? true,setAsks(key, value) {kept.asks[key] = value}},
    source:{settings:() => host,async changeSettings(settings) {host = settings}},
    textWidth:{get value() {return kept.width},set(place, value) {kept.width = {...kept.width,[place]:value}}},
    switches:{isOn:name => !kept.off.includes(name),async set(name, on) {kept.off = on ? [] : [name]}},
    extensions:() => [{name:'notes',title:'Notes'}]
  })});
  return {catalogue,kept,host:() => host,setHost(settings) {host = settings}};
}

test('each setting takes each of its values and has it then',async () => {
  const {catalogue} = createWindow();
  for (const {name,values,about,title} of catalogue.list()) {
    assert.ok(about && title,name);
    for (const value of values) {
      await catalogue.change(name,value);
      assert.equal(catalogue.list(name)[0].value,value,name);
    }
  }
});

test('a change reaches the place of its page and leaves the other settings',async () => {
  const {catalogue,kept,host} = createWindow();
  assert.deepEqual(await catalogue.change('archive','OFF'),{name:'archive',title:'Archive',from:'on',to:'off'});
  assert.equal(kept.archive,false);
  await catalogue.change('ask.close-project','off');
  assert.deepEqual(kept.asks,{closeProject:false});
  await catalogue.change('summaries.calls','50');
  assert.deepEqual(host(),{summaries:{enabled:false,part_size:50,agents:{}},provider_limits:true,agents_read:'all'});
  await catalogue.change('extension.notes','off');
  assert.deepEqual(kept.off,['notes']);
  const {painted} = kept;
  await catalogue.change('archive','off');
  assert.equal(kept.painted,painted,'nothing changed, but the page was drawn again');
});

test('the records of the memory can go off only if something picks them',async () => {
  const {catalogue,host,setHost} = createWindow(),isThere = () => catalogue.list().some(({name}) => name === 'memory.records');
  assert.equal(isThere(),false,'an older host');
  setHost({memory_recall:true,memory_model:'nobody'});
  assert.equal(isThere(),false,'nobody picks them');
  setHost({memory_recall:true,memory_model:null});
  assert.equal(isThere(),true,'this computer picks them');
  setHost({memory_recall:true,memory_model:'typesafe'});
  await catalogue.change('memory.records','off');
  assert.deepEqual(host(),{memory_recall:false,memory_model:'typesafe'});
});

test('a wrong value or name changes nothing and tells what is right',async () => {
  const {catalogue,kept} = createWindow();
  await assert.rejects(catalogue.change('sidebar.helpers','cards'),{hint:'Its values are: line, stack'});
  assert.equal(kept.helpers,'line');
  for (const name of ['private-projects','agents_read','passwords']) await assert.rejects(catalogue.change(name,'off'),/no setting/);
});

test('settings of a host that does not answer or does not know them are not there',() => {
  const {catalogue,setHost} = createWindow(),names = () => catalogue.list().map(({name}) => name).filter(name => /summaries|limits/.test(name));
  assert.deepEqual(names(),['summaries','summaries.calls','limits']);
  setHost({summaries:{enabled:true}});
  assert.deepEqual(names(),['summaries']);
  setHost(undefined);
  assert.deepEqual(names(),[]);
});

test('an extension adds settings with values that it checks itself, until it goes off',async () => {
  const {catalogue} = createWindow();
  let font = 'A';
  const remove = catalogue.add(() => [{name:'font',title:'Font',about:'The font.',values:['A'],accepts:name => name === 'B',get:() => font,set(value) {font = value}}]);
  await catalogue.change('font','B');
  assert.equal(font,'B');
  await assert.rejects(catalogue.change('font','C'));
  remove();
  assert.throws(() => catalogue.list('font'),/no setting/);
});

const commands = new Map();
let entries,chat,answer;
addCommands({
  addCommand:(usage,{run}) => commands.set(usage,run),
  ownChat:async () => chat,
  async host(method, path, body) {
    if (method === 'GET') return entries.filter(({type}) => type === new URLSearchParams(path.split('?')[1]).get('type'));
    entries.push(body,{type:'settings-answer',data:{id:'other',error:'Not yours'}});
    const data = answer?.(body.data);
    if (data) entries.push({type:'settings-answer',data:{id:body.data.id,...data}});
  }
});
const change = (name, value) => commands.get('settings set <name> <value>')({name,value},{});
beforeEach(() => {
  entries = [];
  chat = {agent:'pi',session:'one'};
});

test('the command gives the answer of the window to its own request',async () => {
  answer = ({name,value}) => ({changed:{name,title:'Archive',from:'on',to:value}});
  const {text,json} = await change('archive','off');
  assert.match(text,/"on" is now "off"/);
  assert.equal(json.to,'off');
  assert.match((await change('archive','on')).text,/already/);
  answer = () => ({settings:[{name:'archive',about:'Keep them.',values:['on','off'],value:'on'}]});
  assert.match((await commands.get('settings [name]')({},{})).text,/^archive = on\n[^]*Only the user/);
});

test('an error of the window, no window and no chat are errors of the command',async () => {
  answer = () => ({error:'There is no setting "x"',hint:'circus settings lists them'});
  await assert.rejects(change('x','off'),{kind:'usage',hint:'circus settings lists them'});
  answer = undefined;
  await assert.rejects(change('archive','off'),{kind:'not_ready'});
  chat = null;
  await assert.rejects(change('archive','off'),{kind:'not_found'});
});
