// Build one offline page. The desktop and chat frames come from the same source as Circus.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
import {gzipSync} from 'node:zlib';
import {assembleApp} from '../src/assemble.mjs';
import {statePlayer} from '../src/states/assemble.mjs';

const read = file => readFileSync(new URL(file,import.meta.url),'utf8');
const source = file => read('../src/' + file);
const player = statePlayer(file => file === 'states/catalog/index.js' ? read('shop.js') : source(file));
const script = text => '<script>' + text + '</script>';
const setup = script(read('frame.js'));
const start = script(player + ".require('play')('shop').catch(parent.failed)");
const app = assembleApp(file => {
  const page = source(file);
  if (!['frame.html','desktop.html'].includes(file)) return page;
  const tag = '<meta charset="utf-8">';
  if (!page.includes(tag)) throw new Error('No start of ' + file);
  return page.replace(tag,() => tag + setup + (file === 'desktop.html' ? start : ''));
},undefined,0,{edition:'edition-prototype.js'});

const html = read('index.html').replace('/*DESKTOP*/',gzipSync(app).toString('base64'));
const path = process.argv[2] ?? '.local/try-circus/index.html';
mkdirSync(dirname(path),{recursive:true});
writeFileSync(path,html);
console.log(path);
