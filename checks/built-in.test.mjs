// A built-in extension knows only `circus` and its own files, and the core does not know the extension.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join,posix,relative,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundleBuiltIn} from '../src/extensions/bundle.mjs';

const root = fileURLToPath(new URL('../src/',import.meta.url));
const paths = readdirSync(root,{recursive:true,withFileTypes:true}).filter(entry => entry.isFile())
  .map(entry => relative(root,join(entry.parentPath,entry.name)).replaceAll(sep,'/'));
const read = file => readFileSync(root + file,'utf8');
const folders = JSON.parse(read('built-in/index.json'));
const describe = folder => JSON.parse(read(`built-in/${folder}/package.json`));

const REQUIRE = /\brequire\(\s*(['"`])(.*?)\1/g,IMPORT = /\bimport\s*\(|^\s*import\s/m;

/** Returns the imports of an extension that lead out of its folder. files: {path in the folder: text}. */
function waysOut(files) {
  return Object.entries(files).flatMap(([file,text]) => {
    // The half for circus runs in Node.js as a module. It can load a package that it installed itself, by its address,
    // and circus.cjs, which the page brings with it.
    if (file.endsWith('.ts')) return [...text.matchAll(/\bfrom "(.*?)"|\bimport\(\s*(.*?)\)/g)].map(([,name,late]) => name ?? late)
      .filter(name => !/^node:|^pathToFileURL\(/.test(name) && !(name.startsWith('./') && name.slice(2) in files) && name !== './circus.cjs').map(name => `${file}: ${name}`);
    // The programs of circus.servers run in Node.js as modules.
    if (file.startsWith('server/')) return [...text.matchAll(/\bfrom '(.*?)'|\bimport\(\s*(.*?)\)/g)].map(([,name,late]) => name ?? late)
      .filter(name => !name.startsWith('node:') && !(/^\.\.?\//.test(name) && posix.join(posix.dirname(file),name) in files)).map(name => `${file}: ${name}`);
    const asked = [...text.matchAll(REQUIRE)].map(([,,name]) => name).filter(name => {
      const path = posix.join(posix.dirname(file),name);
      return !/^\.\.?\//.test(name) || !(path in files || path + '.js' in files);
    });
    return [...asked,...IMPORT.test(text) ? ['import'] : []].map(name => `${file}: ${name}`);
  });
}
/** Returns the files of the core that import or name an extension. files: {path in src: text}. */
function waysIn(files, extensions) {
  const names = extensions.flatMap(({name,title}) => [`docExtension-${name}`,`'${title}'`,`"${title}"`,`>${title}<`]);
  return Object.entries(files)
    .filter(([,text]) => /built-in\/[\w.]/.test(text) || names.some(name => text.includes(name)))
    .map(([file]) => file);
}
const filesOf = folder => Object.fromEntries(describe(folder).files.map(file => [file,read(`built-in/${folder}/${file}`)]));
// The list of stand-ins only leaves the samples of an extension out of the app. The states open the extensions as the user does,
// by the words on the screen, and they are only in the prototype.
const NAMES_ALL = path => path === 'app/stand-ins.mjs' || path.startsWith('states/catalog/');
const core = Object.fromEntries(paths.filter(path => !path.startsWith('built-in/') && !NAMES_ALL(path) && /\.(m?js|json|html|css)$/.test(path))
  .map(path => [path,read(path)]));
const extensions = folders.map(folder => describe(folder).circus);
/** The extensions in Circus Core itself, BUILT_IN in its commands/mod.rs. One of the app with such a name takes their commands away. */
const NAMES_OF_CORE = ['clowns','helpers','history','instructions','memory','programs','routines','tasks','websearch'];

test('package.json lists all files of the extension',() => {
  for (const folder of folders) {
    const start = `built-in/${folder}/`,there = paths.filter(path => path.startsWith(start)).map(path => path.slice(start.length));
    assert.deepEqual([...describe(folder).files,'package.json'].sort(),there.sort());
  }
});

test('no extension takes the place of one in Circus Core',() => {
  assert.deepEqual(extensions.map(({name}) => name).filter(name => NAMES_OF_CORE.includes(name)),[]);
});

test('an extension imports only its own files',() => {
  for (const folder of folders) {
    assert.deepEqual(waysOut(filesOf(folder)),[]);
    const files = filesOf(folder);
    for (const planted of ["require('panels/index')","require('../../panels/index')","await import('../../kit.js')"]) {
      assert.equal(waysOut({...files,'index.js':files['index.js'] + '\n' + planted}).length,1,planted);
    }
  }
});

test('the core does not import or name an extension',() => {
  assert.deepEqual(waysIn(core,extensions),[]);
  const {name,title} = extensions[0];
  for (const planted of [`require('built-in/${folders[0]}/index')`,`panels.offer({name:'${title}'})`,`$('docExtension-${name}')`]) {
    assert.deepEqual(waysIn({...core,'prototype.js':core['prototype.js'] + '\n' + planted},extensions),['prototype.js'],planted);
  }
});

// A content says how its places work, see src/contents/places.js. So a new kind needs no change in the annotator.
const KIND = /\b(doc|document|host|content|file)\??\.(kind|film|sound|model|sheet|changes|diff|live|terminal)\b|['"`][^'"`\n]*\.(diff-page|sheet-|sound-|film-|model-view|pricing|page-figure)/;
// The same for the chat and the steps in it, see src/contents/chat-places.js.
const CHAT_PLACE = /\b(mark|current|original|old|m|q|a|b)\??\.(turn|step|own|index|whole|side)\b|(closest|matches|querySelector|querySelectorAll)\('[^']*\.(reply|response|bubble|u-wrap|call|thought|turn)\b/;
const namesKind = files => Object.entries(files).filter(([,text]) => KIND.test(text) || CHAT_PLACE.test(text)).map(([file]) => file);

test('the comments name no kind of content',() => {
  const files = filesOf('annotations');
  assert.deepEqual(namesKind(files),[]);
  for (const planted of ['if (doc.film) return;',"root.querySelector('.sheet-grid')",'if (mark.step) return;',"row.querySelector('.reply .response')"]) {
    assert.deepEqual(namesKind({...files,'notes.js':files['notes.js'] + planted}),['notes.js'],planted);
  }
});

/** Returns what an answer can draw, but no line for the agents names. lines: of one extension. */
const missing = (names, lines) => names.filter(name => !lines.some(line => line.startsWith('```' + name) || line.includes('`<' + name)));
const linesOf = folder => describe(folder).circus.instructions ?? [];

test('the agents know each block that an extension draws',() => {
  // Returns the languages that the files of an extension draw.
  const languagesOf = files => Object.values(files).flatMap(text => [...text.matchAll(/\.addBlock\(\s*(?:'([^']+)'|(\w+))/g)]
    .map(([,language,name]) => language ?? Object.values(files).join('\n').match(new RegExp(`\\b${name}\\s*[=:]\\s*'([^']+)'`))?.[1] ?? name));
  for (const folder of folders) assert.deepEqual(missing(languagesOf(filesOf(folder)),linesOf(folder)),[],`Add an example to built-in/${folder}/package.json`);
  assert.deepEqual(languagesOf(filesOf('questions')),['question']);
  assert.deepEqual(missing(languagesOf({'index.js':"circus.addBlock('chart',draw)"}),linesOf('questions')),['chart']);
});

test('the agents know each tag and block that Circus itself draws in an answer',() => {
  const markup = read('embeds/markup.js'),[,tags] = markup.match(/\bMEDIA = new Set\(\[(.*?)\]\)/);
  // Such as /^html\s+live(?:…)?$/: the words after ``` of a block that Circus draws.
  const blocks = [...markup.matchAll(/= \/\^(\w+)\\s\+(\w+)\(/g)].map(([,...words]) => words.join(' '));
  // <source> is only a part of a film or a sound.
  const names = [...[...tags.matchAll(/'(\w+)'/g)].map(([,tag]) => tag).filter(tag => tag !== 'source'),...blocks];
  assert.ok(names.includes('img') && names.includes('html live'));
  assert.deepEqual(missing(names,linesOf('guide')),[],'Add an example to built-in/guide/package.json');
  assert.deepEqual(missing(['model'],linesOf('guide')),['model']);
});

/** What `circus --skill` also prints, SKILLS in cli/manual.rs of Circus Core, and the commands of the core that the texts of the app name. */
const SKILLS_OF_CORE = [...NAMES_OF_CORE,'config','extensions','machines','places','run'],COMMANDS_OF_CORE = ['agents','browser','instructions','run','websearch'];
/** Returns {skills: {"questions resources": text}, commands: ["work done"], settings: ["archive"], guide: ["start"]} of the app. */
function findKnown() {
  const pages = paths.map(path => path.match(/^built-in\/([\w-]+)\/skill\/([\w-]+)\.md$/)).filter(Boolean);
  const texts = ending => paths.filter(path => path.endsWith(ending) && !path.startsWith('states/')).map(read).join('\n');
  return {
    skills:Object.fromEntries(pages.map(([path,name,page]) => [page === 'SKILL' ? name : `${name} ${page}`,read(path)])),
    commands:[...texts('.ts').matchAll(/\baddCommand\("([a-z ]*[a-z])/g)].map(([,command]) => command),
    settings:[...texts('.js').matchAll(/\bname:'([a-z-]+(?:\.[a-z-]+)?)',title:/g)].map(([,name]) => name)
      .concat(extensions.map(({name}) => 'extension.' + name),[...read('themes/store.js').matchAll(/\bfield\('([a-z]+)'/g)].map(([,name]) => 'theme.' + name)),
    guide:describe('guide').files.map(file => file.match(/^pages\/(.*)\.md$/)?.[1]).filter(Boolean)
  };
}
/** Returns what is wrong in a text for the agents. */
function mistakesIn(text, {skills,commands,settings,guide}) {
  const after = start => text.split('`circus ' + start).slice(1).map(rest => rest.split('`')[0].trim());
  const words = [...text.matchAll(/(?:`|^)circus ([a-z].*?)(?=`|$)/gm)].map(([,line]) => line);
  const isKnown = line => {
    const named = line.match(/^[a-z]+(?: [a-z]+)*/)[0].split(' '),[first] = named;
    if (COMMANDS_OF_CORE.includes(first)) return true;
    const inGroup = commands.filter(command => command.split(' ')[0] === first);
    // A word after a command without commands of its own is its value, such as the page of the guide.
    return inGroup.some(command => command === first) || inGroup.length > 0 && named.length === 1 || inGroup.includes(named.slice(0,2).join(' '));
  };
  return [
    ...text.match(/~\/\.|\/home\/|\/root\/|:\\Users/g) ?? [],
    ...words.filter(line => !isKnown(line)),
    ...after('--skill ').filter(name => !name.startsWith('<') && !(name in skills) && !SKILLS_OF_CORE.includes(name)),
    ...after('guide ').filter(page => !page.startsWith('<') && !guide.includes(page)),
    ...after('settings set ').map(line => line.split(' ')[0]).filter(name => !name.startsWith('<') && !settings.includes(name))
  ];
}

test('each extension has a skill, and the texts for the agents name only what exists',() => {
  const known = findKnown(),{skills} = known;
  for (const {name} of extensions) {
    assert.match(skills[name] ?? '',new RegExp(`^---\nname: ${name}\ndescription: "[^"]+"\n---\n\n# `),`built-in/${name}/skill/SKILL.md`);
    assert.deepEqual(mistakesIn(linesOf(name).join('\n'),known),[],`built-in/${name}/package.json`);
  }
  for (const [name,text] of Object.entries(skills)) {
    assert.deepEqual(mistakesIn(text,known),[],name);
    if (name.includes(' ')) assert.ok(skills[name.split(' ')[0]].includes(`\`circus --skill ${name}\``) || linesOf(name.split(' ')[0]).join().includes(name),`nothing leads to the page ${name}`);
  }
  for (const planted of ['In ~/.circus/a','`circus gifs wrong`','`circus wrong`','`circus --skill wrong`','`circus --skill questions wrong`','`circus guide wrong`','`circus settings set wrong on`']) {
    assert.equal(mistakesIn(planted,known).length,1,planted);
  }
});

test('the page brings the half for circus with all its files, and does not run it',() => {
  const {files,source} = bundleBuiltIn(read).find(({name}) => name === 'emoji'),{circus} = JSON.parse(files['package.json']);
  assert.deepEqual(Object.keys(files).filter(file => !file.endsWith('.ts')),['package.json','skill/SKILL.md']);
  assert.deepEqual(Object.keys(bundleBuiltIn(read).find(({name}) => name === 'browser').files),['skill/SKILL.md']);
  assert.ok(circus.core.slice(2) in files);
  assert.ok(!source.includes('core.ts\":function'));
  const shared = bundleBuiltIn(read).find(({name}) => name === 'questions'),both = JSON.parse(shared.files['package.json']).circus.shared;
  assert.deepEqual(Object.keys(shared.files).filter(file => /\.c?js$/.test(file)).sort(),[...both,'circus.cjs'].sort());
  assert.ok(both.every(file => shared.source.includes(JSON.stringify(file) + ':function')));
  assert.deepEqual(waysOut({'core.ts':'import x from "./other.ts";\nimport y from "../real/host.mjs";'}),['core.ts: ./other.ts','core.ts: ../real/host.mjs']);
});

test('the page does not get the programs of an extension',() => {
  const {source,window,packages} = bundleBuiltIn(read).find(({name}) => name === 'creative-studio');
  assert.ok(source.includes('"viewer.js":function') && !(source + window).includes('"server/'));
  assert.match(packages.studio.sha256,/^[0-9a-f]{64}$/);
  assert.deepEqual(waysOut({'server/a.mjs':"import {x} from './b.mjs';\nimport {y} from '../../real/host.mjs';",'server/b.mjs':''}),['server/a.mjs: ../../real/host.mjs']);
});

test('an import of the core fails when the extension starts',() => {
  const file = `built-in/${folders[0]}/index.js`;
  const [{source}] = bundleBuiltIn(path => path === file ? "require('panels/index');\nmodule.exports = () => {};" : read(path));
  assert.throws(() => new Function('circus',source)({}),/The extension has no file "panels\/index"/);
});
