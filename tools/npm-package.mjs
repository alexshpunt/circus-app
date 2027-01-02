#!/usr/bin/env node
// Builds the folder of the npm package circus-app: the server of src/server.mjs with its page. docs/development.md has the release.
//   node tools/npm-package.mjs <folder> [version]
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { git, versionOf } from '../src/committed.mjs';
import { appPreview } from '../src/live.mjs';
import { filesOf } from './program-files.mjs';

const ROOT = fileURLToPath(new URL('../',import.meta.url)),PROGRAM = 'src/server.mjs';
const FILES = [...filesOf(PROGRAM),'src/server/icon.svg','src/server/icon.ico','src/server/icon.png','LICENSE','THIRD-PARTY-NOTICES.md'];
// The same number as the release of the app from this commit, see release.yml.
const [folder,version = `0.2.${git('rev-list','--count','HEAD')}`] = process.argv.slice(2);
if (!folder) throw new Error('Give the folder for the package.');
if (existsSync(folder)) throw new Error(`${folder} is there already.`);

mkdirSync(folder,{recursive:true});
for (const file of FILES) cpSync(join(ROOT,file),join(folder,file));
cpSync(join(ROOT,'tools/npm-readme.md'),join(folder,'README.md'));
writeFileSync(join(folder,'page.html'),await appPreview(undefined,undefined,versionOf()));
writeFileSync(join(folder,'package.json'),JSON.stringify({
  name:'circus-app',version,description:'Chats with the coding agents of your computer, in your browser',
  keywords:['agents','claude','codex','pi','chat'],homepage:'https://github.com/alexshpunt/circus-app#readme',
  repository:{type:'git',url:'git+https://github.com/alexshpunt/circus-app.git'},bugs:'https://github.com/alexshpunt/circus-app/issues',
  license:'Apache-2.0',type:'module',bin:{'circus-app':PROGRAM},engines:{node:'>=22'}
},null,2) + '\n');
console.log(`circus-app ${version} is in ${folder}`);
