// The records of the clowns and their rows, against a stand-in for Circus Core and without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load-modules.mjs';

const createClient = load('clowns/client');
const FACE = 'face of Circus',OWN = 'picture of the user';

/** Circus Core with one clown. core.away: it does not run. core.meets(run): once, right before the next change. */
function createCore() {
  const core = {sent:[],away:false,clowns:new Map([['pip',{id:'pip',version:1,name:'Pip',agent:'pi',session:null,model:null,level:null,icon:FACE,color:'Blue',chosen:false,archived:false,closed_projects:[],personal_memory:true}]]),
    change(id, changes) {
      const clown = core.clowns.get(id);
      core.clowns.set(id,{...clown,...changes,version:clown.version + 1});
      core.clowns.get(id).name = core.clowns.get(id).name.trim().replace(/\s+/g,' ');
      return core.clowns.get(id);
    },
    async ask({method,path,body}) {
      if (core.away) throw new Error('Circus Core does not run');
      if (core.isOld) return {status:404};
      const id = path.split(/[/?]/)[2];
      if (method === 'GET') return {status:200,body:[...core.clowns.values()]};
      core.sent.push({method,...body});
      if (method === 'PUT') {
        if (core.isBeforeBuiltIn) return {status:404};
        const key = path.split('/')[3];
        if (!core.clowns.has(key)) core.clowns.set(key,{...core.clowns.get('pip'),...body,id:key,built_in:key});
        return {status:200,body:core.clowns.get(key)};
      }
      if (method === 'DELETE' && core.clowns.get(id)?.built_in) {
        core.change(id,{archived:true,session:null});
        return {status:204};
      }
      if (method === 'DELETE') return {status:core.clowns.delete(id) ? 204 : 404};
      core.meets?.();
      core.meets = undefined;
      if (body.version !== core.clowns.get(id).version) return {status:409,body:{error:'stale'}};
      return {status:200,body:core.change(id,body.changes)};
    }};
  return core;
}
/** deleted: what the windows of one computer store. */
function createWindow(core, about = {}, deleted = {ids:[]}) {
  const row = {id:'pip',name:'Pip',agent:'pi',session:undefined,model:undefined,level:undefined,archived:false,icon:FACE,color:'Blue',...about},faults = [];
  const client = createClient({ask:core.ask,rows:() => [row],show:(id, look) => Object.assign(row,look),isChosen:icon => icon !== FACE,deleted:{read:() => deleted.ids,write(ids) {
    deleted.ids = ids;
  }},changed() {},fault:(...fault) => faults.push(fault)});
  return {row,client,faults};
}
const settle = () => new Promise(done => setTimeout(done,5));

test('what the user changes in the row reaches the record',async () => {
  const core = createCore(),{row,client} = createWindow(core);
  await client.read();
  assert.deepEqual(core.sent,[]);
  Object.assign(row,{name:'Pepe',session:'s1',model:'m1',archived:true});
  client.tell();
  await settle();
  const {name,session,model,archived,chosen} = core.clowns.get('pip');
  assert.deepEqual({name,session,model,archived,chosen},{name:'Pepe',session:'s1',model:'m1',archived:true,chosen:false});
  assert.equal(core.sent.length,1);
});
test('the project of a clown follows its row, and an older Circus Core never hears of it',async () => {
  const core = createCore(),{row,client,faults} = createWindow(core);
  await client.read();
  assert.equal(client.hasProjects(),false);
  row.project = 'shop';
  client.tell();
  await settle();
  assert.deepEqual([core.sent,faults],[[],[]]);
  Object.assign(core.clowns.get('pip'),{project:'shop',version:2});
  assert.deepEqual(await client.read(),[],'this window knows the clown');
  assert.equal(client.hasProjects(),true);
  row.project = 'web';
  client.tell();
  await settle();
  assert.equal(core.clowns.get('pip').project,'web');
  core.clowns.set('ada',{...core.clowns.get('pip'),id:'ada',name:'Ada'});
  assert.deepEqual((await client.read()).map(({id}) => id),['ada'],'an agent made this one');
});
test('only a picture of the user keeps the clown from a new one',async () => {
  const core = createCore(),{row,client} = createWindow(core);
  await client.read();
  for (const [look,chosen] of [[{icon:OWN},true],[{color:'Rose'},true],[{icon:FACE},false],[{icon:undefined},false]]) {
    Object.assign(row,look);
    client.tell();
    await settle();
    assert.equal(core.clowns.get('pip').chosen,chosen,JSON.stringify(look));
  }
  assert.equal(core.clowns.get('pip').icon,null);
});
test('the icon that the clown drew comes into the row and does not go back as a choice of the user',async () => {
  const core = createCore(),{row,client} = createWindow(core);
  await client.read();
  core.change('pip',{icon:'drawn'});
  await client.read();
  await settle();
  assert.equal(row.icon,'drawn');
  assert.deepEqual(core.sent,[]);
});
test('a change of the user wins over an icon that the clown drew at the same time',async () => {
  const core = createCore(),{row,client,faults} = createWindow(core);
  await client.read();
  core.meets = () => core.change('pip',{icon:'drawn'});
  row.icon = OWN;
  client.tell();
  await settle();
  const {icon,chosen} = core.clowns.get('pip');
  assert.deepEqual({icon,chosen,row:row.icon},{icon:OWN,chosen:true,row:OWN});
  assert.deepEqual(faults,[]);
});
test('two windows with the same change store it once and do not fail',async () => {
  const core = createCore(),windows = [createWindow(core),createWindow(core)];
  for (const {client} of windows) await client.read();
  for (const {row,client} of windows) {
    row.name = 'Pepe';
    client.tell();
  }
  await settle();
  assert.equal(core.clowns.get('pip').version,2);
  assert.deepEqual(windows.flatMap(({faults}) => faults),[]);
});
test('a window does not undo what another one changed before the list tells it',async () => {
  const core = createCore(),{row,client} = createWindow(core,{model:'m1'});
  await client.read();
  await settle();
  core.sent.length = 0;
  core.change('pip',{name:'Pepe',model:'m2'});
  await client.read();
  client.tell();
  await settle();
  assert.deepEqual(core.sent,[]);
  row.name = 'Pepe';
  client.expire();
  row.name = 'Pip';
  client.tell();
  await settle();
  assert.deepEqual(core.sent.map(({changes}) => changes),[{name:'Pip'}],'the user can take the old name again');
});
test('a name with two spaces is stored once',async () => {
  const core = createCore(),{row,client} = createWindow(core);
  await client.read();
  row.name = 'Pepe  the Great';
  client.tell();
  await settle();
  await client.read();
  await settle();
  assert.equal(core.clowns.get('pip').name,'Pepe the Great');
  assert.equal(core.sent.length,1);
});
test('a change and a deletion without a connection are told when Circus Core is back',async () => {
  const core = createCore(),{row,client,faults} = createWindow(core);
  await client.read();
  core.away = true;
  row.name = 'Pepe';
  client.tell();
  await settle();
  core.away = false;
  await client.read();
  await settle();
  assert.equal(core.clowns.get('pip').name,'Pepe');
  core.away = true;
  await client.remove('pip');
  core.away = false;
  await client.read();
  assert.equal(core.clowns.size,0);
  assert.deepEqual(faults,[]);
});
test('the user closes and opens projects for a clown, also in two windows at once',async () => {
  const core = createCore(),windows = [createWindow(core),createWindow(core)],[one,two] = windows.map(({client}) => client);
  for (const client of [one,two]) await client.read();
  await Promise.all([one.see('pip',{project:'diary',isOpen:false}),one.see('pip',{project:'taxes',isOpen:false}),one.see('pip',{isOpen:false})]);
  await two.see('pip',{project:'letters',isOpen:false});
  await one.see('pip',{project:'taxes',isOpen:true});
  const {closed_projects,personal_memory} = core.clowns.get('pip');
  assert.deepEqual({closed_projects,personal_memory},{closed_projects:['diary','letters'],personal_memory:false});
  const {length} = core.sent;
  await one.see('pip',{project:'diary',isOpen:false});
  assert.equal(core.sent.length,length,'it is closed already');
  core.away = true;
  await assert.rejects(one.see('pip',{isOpen:true}),/does not run/);
  core.away = false;
  await one.see('pip',{isOpen:true});
  assert.equal(core.clowns.get('pip').personal_memory,true,'a failure does not stop the next change');
});
test('a clown that was deleted without Circus Core stays deleted in the next window',async () => {
  const core = createCore(),deleted = {ids:[]},{client} = createWindow(core,{},deleted);
  await client.read();
  core.away = true;
  await client.remove('pip');
  core.away = false;
  const next = createWindow(core,{},deleted).client;
  const reading = next.read();
  await Promise.resolve();
  assert.deepEqual(next.records(),[],'its row does not come back meanwhile');
  await reading;
  assert.equal(core.clowns.size,0);
  assert.deepEqual(deleted.ids,[]);
});
test('several clowns that change at once do not wait for each other without an end',async () => {
  const core = createCore(),rows = ['pip','bob','coco'].map(id => ({id,name:id,agent:'claude',archived:false}));
  for (const {id} of rows) core.clowns.set(id,{...core.clowns.get('pip'),id,name:id});
  let looks = 0;
  const client = createClient({ask:core.ask,rows() {
    // An endless chain of promises would stop the whole test run.
    if (++looks > 200) throw new Error('The rows are read without an end');
    return rows;
  },show() {},isChosen:() => false,deleted:{read:() => [],write() {}},changed() {},fault(...fault) {
    throw new Error(fault.join(' '));
  }});
  await client.read();
  rows[0].name = 'Pepe';
  client.tell();
  client.tell();
  await settle();
  assert.equal(core.clowns.get('pip').name,'Pepe');
  assert.ok(looks < 60,`${looks} looks at the rows`);
});
test('an icon that the clown replaced is no choice of the user',async () => {
  const core = createCore(),{row,client} = createWindow(core);
  await client.read();
  for (const icon of ['first drawing','second drawing']) {
    core.change('pip',{icon});
    await client.read();
  }
  assert.equal(row.icon,'second drawing');
  // The list of the other window is late.
  row.icon = 'first drawing';
  client.tell();
  await settle();
  assert.equal(row.icon,'second drawing');
  assert.equal(core.clowns.get('pip').chosen,false);
  row.icon = OWN;
  client.tell();
  await settle();
  assert.equal(core.clowns.get('pip').chosen,true,'the user can still choose');
});
test('a clown that comes with Circus is made once and is never deleted',async () => {
  const core = createCore(),{client} = createWindow(core);
  await client.read();
  assert.equal((await client.createBuiltIn('guide',{name:'Ringmaster'})).built_in,'guide');
  core.change('guide',{name:'Bob'});
  assert.equal((await client.createBuiltIn('guide',{name:'Ringmaster'})).name,'Bob');
  await client.remove('guide');
  assert.equal(client.records().find(({id}) => id === 'guide').archived,true);
  core.isBeforeBuiltIn = true;
  assert.equal(await client.createBuiltIn('other',{name:'Other'}),undefined);
});
test('a Circus Core from before the clowns has none',async () => {
  const core = createCore(),{client} = createWindow(core);
  core.isOld = true;
  await client.read();
  assert.equal(client.isHere(),false);
});
test('Circus knows the faces that it drew',() => {
  load('agents/icon').setAgents({piLogo:'<svg viewBox="0 0 1 1"></svg>',harnesses:[]});
  const {looks,appearanceOf,isFace} = load('clowns/face');
  for (const agent of ['claude','codex','pi','opencode','antigravity','another']) for (const look of looks) assert.ok(isFace(appearanceOf(agent,look).icon),agent);
  assert.equal(isFace('data:image/svg+xml;base64,PHN2Zz4='),false);
  assert.equal(isFace('Star'),false);
});
