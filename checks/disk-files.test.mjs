// How the page reads a file from the disk, what kind of file it is, and where a comment on lines is after a change.
// Run: node --test checks/disk-files.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load as loadModule } from './load-modules.mjs';

const createDisk = loadModule('files/disk'), { inRows } = loadModule('files/again'), { sizeText } = loadModule('files/formats');

const PART_BYTES = 1024 * 1024;

/** A disk with one file, and the starts of the parts that the page asked for. */
function diskOf(content) {
  const bytes = Buffer.from(content), asked = [];
  const disk = createDisk({folder:() => '/shop',machine:() => undefined,system:{
    async file(action,{from}) {
      assert.equal(action,'read');
      asked.push(from);
      return {data:bytes.subarray(from,from + PART_BYTES).toString('base64'),size:bytes.length};
    }
  }});
  return {disk,asked};
}
const load = (path,content) => diskOf(content).disk.load(path);

test('takes the kind of a file from its name, or from its bytes', async () => {
  assert.equal((await load('photo.PNG','any')).kind,'picture');
  assert.equal((await load('film.webm','any')).kind,'film');
  assert.equal((await load('README.md','# Shop')).kind,'markdown');
  assert.equal((await load('Makefile','all:\n')).text,'all:\n');
  assert.equal((await load('empty','')).text,'');
  assert.deepEqual(await load('shop.pak',[80,0,1]),{kind:'unknown',size:3});
  assert.equal((await load('latin.txt',[0x63,0x61,0x66,0xe9])).kind,'unknown');
  assert.equal((await load('windows.txt',[0xff,0xfe,0x41,0,0x42,0])).text,'AB');
});

test('reads a long picture whole and in order', async () => {
  const content = Buffer.alloc(PART_BYTES * 2 + 5,'abc'), {disk,asked} = diskOf(content), progress = [];
  const {blob} = await disk.load('photo.png',{progress:(here,all) => progress.push([here,all])});
  assert.deepEqual(asked,[0,PART_BYTES,PART_BYTES * 2]);
  assert.ok(content.equals(Buffer.from(await blob.arrayBuffer())));
  assert.deepEqual(progress.at(-1),[content.length,content.length]);
});

test('reads only the start of a long text and ends it with a whole line', async () => {
  const {disk,asked} = diskOf('a line with ünïcode\n'.repeat(400_000)), {text,cut} = await disk.load('long.log');
  assert.deepEqual(asked,[0,PART_BYTES]);
  assert.ok(cut);
  assert.ok(text.length > 1_500_000 && text.endsWith('ünïcode\n'));
});

test('stops when nobody needs the file any more', async () => {
  const {disk,asked} = diskOf(Buffer.alloc(PART_BYTES * 3));
  assert.equal(await disk.load('film.mp4',{stopped:() => asked.length === 2}),null);
  assert.equal(asked.length,2);
});

const rowsOf = lines => lines.map((text,index) => ({text,index}));
const onLine = (row,code) => ({anchor:{rows:[row]},code,quote:code});

test('finds the lines of a comment after a change', () => {
  assert.deepEqual(inRows(rowsOf(['new','a','b']),onLine(0,'a')).rows,[1]);
  assert.deepEqual(inRows(rowsOf(['new','a','b','c']),{anchor:{rows:[0,1]},code:'a\nb',quote:'a\nb'}).rows,[1,2]);
  // The same line is there more than once. The nearest one is meant.
  assert.deepEqual(inRows(rowsOf(['}','x','y','}','z']),onLine(4,'}')).rows,[3]);
});

test('has no place for a comment whose text is gone', () => {
  assert.equal(inRows(rowsOf(['a','B']),onLine(1,'b')),null);
  assert.equal(inRows(rowsOf(['a','x','b']),{anchor:{rows:[0,1]},code:'a\nb',quote:'a\nb'}),null);
});

test('follows words in a line that changed, but only when they are there once', () => {
  const words = {anchor:{rows:[0],start:4,end:9},code:'pay(total)',quote:'total'};
  const {rows,start,end} = inRows(rowsOf(['','await pay(total, tax)']),words);
  assert.deepEqual([rows,start,end],[[1],10,15]);
  assert.equal(inRows(rowsOf(['log(total)','send(total)']),words),null);
});

test('splits the address of a link into the file and the line', () => {
  const lineOf = loadModule('links/line');
  assert.deepEqual(lineOf('README.md:9'),{path:'README.md',line:9});
  assert.deepEqual(lineOf('src/pay.js:12:4'),{path:'src/pay.js',line:12});
  assert.deepEqual(lineOf('src/pay.js:12-20'),{path:'src/pay.js',line:12});
  for (const address of ['src/pay.js','localhost:3000','https://example.com:80/a','mailto:ada@example.com'])
    assert.deepEqual(lineOf(address),{path:address,line:undefined});
});

test('finds the file that a document names', () => {
  const pathFrom = loadModule('links/path'),from = (name,href) => pathFrom(name,href,'/home/ada/C# shop');
  assert.equal(from('docs/a.md','img/b.png?raw#top'),'docs/img/b.png');
  assert.equal(from('docs/a.md','../README.md'),'README.md');
  assert.equal(from('docs/a.md','my%20plan.md'),'docs/my plan.md');
  assert.equal(from('a.md','100%.png'),'100%.png');
  assert.equal(from('a.md','../lib/b.md'),'/home/ada/lib/b.md');
  assert.equal(from('/home/ada/lib/b.md','../C%23%20shop/a.md'),'a.md');
  assert.equal(from('a.md','/etc/hosts'),'/etc/hosts');
  assert.equal(pathFrom('docs/a.md','b.md'),'docs/b.md');
  assert.equal(pathFrom('docs/a.md','../b.md','~/shop'),'b.md');
  assert.equal(pathFrom('a.md','../lib/b.md','~/shop'),'~/lib/b.md');
  assert.equal(pathFrom('a.md','/etc/hosts','~/shop'),'/etc/hosts');
  for (const href of ['https://example.com/a.md','//example.com/a.md','#top','mailto:ada@example.com']) assert.equal(from('a.md',href),undefined);
});

test('finds the file that a document on Windows names', () => {
  const pathFrom = loadModule('links/path'),from = (name,href) => pathFrom(name,href,'C:/Мои проекты');
  assert.equal(from('docs/a.md','../план%20работы.md'),'план работы.md');
  assert.equal(from('docs/a.md','img%5Cb.png'),'docs/img/b.png');
  assert.equal(from('a.md','c:\\Мои проекты\\src\\a.md'),'src/a.md');
  assert.equal(from('a.md','D:/lib/b.md'),'D:/lib/b.md');
  assert.equal(from('C:/lib/b.md','c.md'),'C:/lib/c.md');
  assert.equal(from('a.md','https://example.com/a.md'),undefined);
});

test('does not read a file that is too large for its place', async () => {
  const {disk,asked} = diskOf(Buffer.alloc(PART_BYTES * 3));
  assert.equal(await disk.blob('film.mp4',PART_BYTES * 2),null);
  assert.deepEqual(asked,[0]);
  assert.equal((await disk.blob('film.mp4',PART_BYTES * 3)).size,PART_BYTES * 3);
});

test('searches all names of the project, and says when some are missing', async () => {
  const createTree = loadModule('files/disk-tree');
  const search = async (found,text) => {
    const tree = createTree({disk:{names:async () => found},fileOf:path => ({path}),change() {}});
    await new Promise(done => tree.search(text,done));
    const {rows,note} = tree.search(text);
    return [rows.map(({path}) => path),note];
  };
  const names = ['src/pay.js','docs/repay.md','pay/a.txt'];
  assert.deepEqual(await search({names,cut:false},'pay'),[names,'']);
  assert.deepEqual(await search({names,cut:false},'x.png'),[[],'No files match']);
  assert.match((await search({names,cut:true},'x.png'))[1],/^No files match\. The search knows only the first 3 files/);
});

test('forgets the names of a folder that the chat left', async () => {
  const createTree = loadModule('files/disk-tree'),answers = [];
  const tree = createTree({disk:{names:() => new Promise(done => {answers.push(done)})},fileOf:path => ({path}),change() {}});
  const first = new Promise(done => tree.search('a',done));
  tree.reset();
  answers[0]({names:['old/a.js'],cut:false});
  await first;
  const second = new Promise(done => tree.search('a',done));
  answers[1]({names:['new/a.js'],cut:false});
  await second;
  assert.deepEqual(tree.search('a').rows.map(({path}) => path),['new/a.js']);
});

test('keeps the content under a comment that began while the new content came', async () => {
  const drawn = [],entry = {name:'a.txt',kind:'text',page:{},file:{text:'old',facts:{size:3}}},doc = {...entry};
  let active,come;
  const content = loadModule('files/content')({
    disk:{find:async () => ({size:4}),load:() => new Promise(done => {come = () => done({kind:'text',text:'new'})})},
    notes:{annotations:[],documents:{},active:() => active},
    prepare() {},draw:({file}) => {drawn.push(file.text)},shown:() => true,done() {},formatOf() {}
  });
  async function renew(meanwhile) {
    come = null;
    const renewed = content.renew(entry);
    while (!come) await new Promise(setImmediate);
    meanwhile?.();
    come();
    await renewed;
  }
  // A comment on another file does not matter, and one on a picture of this file does.
  await renew(() => {active = {doc:{host:entry}}});
  assert.deepEqual([drawn,entry.file.text],[[],'old']);
  active = {doc};
  await renew();
  assert.deepEqual([drawn,entry.file.text],[['new'],'new']);
});

test('says the size of a file in short', () => {
  assert.deepEqual([5,2662,1_100_000,5_452_595].map(sizeText),['5 bytes','2.6 KB','1.0 MB','5.2 MB']);
});
