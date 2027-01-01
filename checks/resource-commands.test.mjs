// `circus resources` with a stand-in of Circus Core. It runs the files that the page brings to the core, with the real Markdown.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {after,test} from 'node:test';
import {pathToFileURL} from 'node:url';
import {bundleBuiltIn} from '../src/extensions/bundle.mjs';

const root = await mkdtemp(join(tmpdir(),'resources-')),shop = join(root,'shop'),out = join(root,'out');
after(() => rm(root,{recursive:true}));
async function put(folder, files) {
  for (const [name,text] of Object.entries(files)) {
    await mkdir(dirname(join(folder,name)),{recursive:true});
    await writeFile(join(folder,name),text);
  }
}
const {files} = bundleBuiltIn(file => readFileSync(new URL('../src/' + file,import.meta.url),'utf8')).find(({name}) => name === 'questions');
await put(join(root,'extension'),files);
await put(shop,{'plan.md':'# Plan','img/new lamp.png':'PNG'});
const {default:startResources} = await import(pathToFileURL(join(root,'extension/core.ts')).href);

const ASKED = '```question\nWhich lamp?\n- Round\n- Square\n```';
const says = (messageId, text, more) => ({sessionUpdate:'agent_message',messageId,content:[{type:'text',text}],_meta:{...more}});
const PARTS = {
  last:{before:'older',updates:[{sessionUpdate:'user_message',messageId:'u1',content:[{type:'text',text:'[mine](https://mine.example)'}]},
    says('a3','> The [guide](https://example.org/a?b=1&c=2) helps. Next.\n\n![x](src/pay.js:2-9) <img src="cat.gif" frame="none">'),
    says('x1','[note](https://note.example)',{'app.circus/fromExtension':'plan'}),says('a4',ASKED)]},
  older:{before:null,updates:[says('a1',`See [the plan](plan.md), ![The lamp](<img/new lamp.png>) and [gone](${shop}/gone.txt).`),
    says('a2','| a |\n|---|\n| [the plan](plan.md) |\n\n<details><summary>More</summary>\n\n[old](https://old.example) shop\n\n</details>')]}
};
const BLOCKS = [{from_user:false,text:ASKED,time:'t1'},{from_user:true,text:'**Which lamp?** Round',time:'t2'}];

/** Returns run(name, args). own: the terminal of the caller. */
function start({own = 't7'} = {}) {
  const commands = new Map();
  startResources({
    addCommand:(usage,command) => commands.set(usage.replace(/ [<[].*/,''),command),
    ownAgent:async () => own,
    call:async (method,{terminal}) => ({address:terminal,cwd:shop}),
    async host(method,path,body) {
      if (path === '/terminals/t7/chat') return {agent:'pi',session:'one'};
      if (path.startsWith('/terminals/')) throw Object.assign(new Error('no chat'),{status:404});
      if (path === '/blocks') return [{messages:BLOCKS}];
      if (path.startsWith('/entries?')) return [];
      assert.equal(path,'/agents/pi/history');
      return PARTS[body.before ?? 'last'];
    }
  });
  return (name, args = {}) => commands.get('resources ' + name).run(args,{folder:root,caller:'test'});
}
const run = start();
const find = async args => (await run('ls',args)).json.items;

test('an agent finds all that its whole chat has, with full paths',async () => {
  assert.deepEqual(await find(),[
    {kind:'question',question:'Which lamp?',answer:'Round',options:['Round','Square']},
    {kind:'picture',path:join(shop,'img/new lamp.png')},
    {kind:'file',path:join(shop,'plan.md')},{kind:'file',path:join(shop,'gone.txt')},
    {kind:'quote',path:join(shop,'src/pay.js'),lines:[2,9]},
    {kind:'link',title:'guide',url:'https://example.org/a?b=1&c=2',said:'The guide helps.'},{kind:'link',title:'old',url:'https://old.example',said:'old shop'}]);
  assert.deepEqual((await find({words:['LAMP']})).map(({kind}) => kind),['question','picture']);
  assert.deepEqual(await find({words:['guide helps'],kind:['link','file']}),[{kind:'link',title:'guide',url:'https://example.org/a?b=1&c=2',said:'The guide helps.'}]);
  assert.deepEqual(await start({own:null})('ls',{chat:'t7',kind:['quote']}).then(({json}) => json.items.length),1);
});

test('an archive and a folder get the files and the lists',async () => {
  const {json} = await run('export',{path:'out/shop.zip'});
  assert.deepEqual(json,{path:join(out,'shop.zip'),files:['plan.md','img/new lamp.png'],missing:[join(shop,'gone.txt')]});
  const read = 'import sys,zipfile\nz=zipfile.ZipFile(sys.argv[1])\nassert z.testzip() is None\nprint("\\n".join(z.namelist()))';
  assert.deepEqual(execFileSync('python3',['-c',read,json.path],{encoding:'utf8'}).trim().split('\n'),['plan.md','img/new lamp.png','resources.md','resources.json']);
  await run('export',{path:'out/all/'});
  assert.deepEqual((await readdir(join(out,'all'))).sort(),['img','plan.md','resources.json','resources.md']);
  assert.equal(await readFile(join(out,'all/img/new lamp.png'),'utf8'),'PNG');
  await run('export',{path:'out/one/',words:['plan.md']});
  assert.deepEqual(await readdir(join(out,'one')),['plan.md']);
});

test('a list is Markdown or JSON',async () => {
  await run('export',{path:'out/links.md',kind:['link']});
  assert.match(await readFile(join(out,'links.md'),'utf8'),/^- \[guide\]\(https:\/\/example\.org\/a\?b=1&c=2\): The guide helps\.\n/);
  await run('export',{path:'out/all.json',words:['plan']});
  assert.deepEqual(JSON.parse(await readFile(join(out,'all.json'),'utf8')),{files:[{path:'plan.md'}]});
});

test('a wrong call has a reason and changes no file',async () => {
  await put(out,{'there.md':'mine'});
  await assert.rejects(run('export',{path:'out/there.md'}),{kind:'invalid_params',message:/is there already/});
  assert.equal(await readFile(join(out,'there.md'),'utf8'),'mine');
  // The folder of the project itself.
  await assert.rejects(run('export',{path:shop + '/'}),{kind:'invalid_params'});
  assert.equal(await readFile(join(shop,'plan.md'),'utf8'),'# Plan');
  for (const [args,kind] of [[{path:'out/a.txt'},'invalid_params'],[{path:'out/a.zip',kind:['link']},'invalid_params'],[{path:'out/a.zip',words:['gone.txt']},'not_found'],
    [{path:'out/a.md',words:['nowhere']},'not_found'],[{path:'out/a.md',kind:['film']},'invalid_params'],[{path:'out/a.md',chat:'t9'},'not_found']]) await assert.rejects(run('export',args),{kind},JSON.stringify(args));
  await assert.rejects(start({own:null})('ls'),{kind:'not_found'});
});
