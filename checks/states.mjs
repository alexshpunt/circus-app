// Opens each state of Circus Prototype in a browser and refuses one that shows an error, see docs/states.md.
//   node checks/states.mjs                        all states
//   node checks/states.mjs updates chat/working   only those with one of these words in their ID
//   node checks/states.mjs --shots .local/states  saves a picture of each one
//   node checks/states.mjs --missing              lists the code of the interface that no state runs
//   node checks/states.mjs --since origin/develop the same, only for the lines that changed since this commit, and refuses them
//   node checks/states.mjs --part 0/6 --save a/0  a part of the states. The file gets which code ran in it
//   node checks/states.mjs --from a --since main  opens no state and takes the files of all parts from this folder
import {existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import Module,{createRequire} from 'node:module';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {assembleApp} from '../src/assemble.mjs';
import {assembleStates} from '../src/states/assemble.mjs';
import {createCoverage} from './lib/coverage.mjs';
import {watchPage} from './lib/page-coverage.mjs';
import {changesSince,drawing,isExcused,needsStates} from './lib/uncovered.mjs';

const root = fileURLToPath(new URL('../',import.meta.url)),settings = root + '.local/checks.env';
if (existsSync(settings)) {
  process.loadEnvFile(settings);
  // Node has read NODE_PATH already.
  Module._initPaths();
}
const {values,positionals:words} = parseArgs({allowPositionals:true,options:{jobs:{type:'string',default:'4'},shots:{type:'string'},missing:{type:'boolean'},since:{type:'string'},part:{type:'string',default:'0/1'},save:{type:'string'},from:{type:'string'},wide:{type:'string',default:'1500'}}});
const changes = values.since && changesSince(values.since,root),changed = changes && [...changes.keys()].filter(needsStates);
const {chromium} = createRequire(import.meta.url)('./lib/browser.cjs');
const read = file => readFileSync(new URL('../src/' + file,import.meta.url),'utf8');
const html = assembleStates(read,assembleApp(read,undefined,0,{edition:'edition-prototype.js'}));
const measures = values.missing || values.since || values.save,coverage = createCoverage();
const LIMIT_MS = 60_000;
// The page keeps the memory of its last states.
const STATES_OF_PAGE = 5;

/** Opens the states and collects which code ran. */
async function openStates() {
  // No person presses anything here, and without a press the browser refuses a sound at times, also a muted one.
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--autoplay-policy=no-user-gesture-required']});
  async function newPage() {
    const page = await browser.newPage({viewport:{width:Number(values.wide),height:900}});
    // Nothing goes out: each address gives the page itself.
    await page.route('**/*',route => /^(?:blob|data):/.test(route.request().url()) ? route.continue() : route.fulfill({contentType:'text/html',body:html}));
    return page;
  }
  const first = await newPage();
  first.on('pageerror',({stack}) => console.error('The list of the states does not open: ' + stack));
  await first.goto('https://runner.invalid/');
  if (!await first.locator('#states .find-field svg').count()) {
    await browser.close();
    throw new Error('The state catalog did not load its search icon.');
  }
  const all = await first.evaluate(() => [...document.querySelectorAll('#list button')].map(({dataset}) => dataset.id));
  await first.close();
  const [part,parts] = values.part.split('/').map(Number);
  const queue = all.filter(id => !words.length || words.some(word => id.includes(word))).filter((_, index) => index % parts === part);
  if (!queue.length) {
    console.error('No state has these words. The states are: ' + all.join(', '));
    process.exit(2);
  }
  const count = queue.length,failed = [];
  if (values.shots) mkdirSync(values.shots,{recursive:true});

  /** A page for some states, one after the other, as the user opens them. show(id) gives the errors of the state. */
  async function openPage() {
    const page = await newPage();
    let errors;
    page.on('pageerror',({message,stack}) => errors.push(stack?.split('\n').slice(0,4).join('\n') ?? message));
    page.on('console',message => message.type() === 'error' && errors.push(message.text()));
    const watched = measures && await watchPage(page,coverage);
    return {
      async show(id) {
        errors = [];
        try {
          // The page is there after its first state. Then only the end of the address changes.
          await page.evaluate(() => {if (document.body) document.body.dataset.state = 'opening'});
          await page.goto('https://runner.invalid/#' + id);
          await page.waitForFunction(() => ['open','failed'].includes(document.body?.dataset.state),null,{timeout:LIMIT_MS});
          const problem = await page.evaluate(() => document.getElementById('problem').textContent);
          if (problem) errors.unshift(problem);
          // The end of the last movement.
          await page.waitForTimeout(250);
          if (watched) await watched.takeStyles();
          if (values.shots) await page.screenshot({path:join(values.shots,id.replaceAll('/','--') + '.png')});
        } catch (error) {
          errors.push(error.message);
        }
        return errors;
      },
      async close() {
        if (watched) await watched.takeScripts();
        await page.close();
      }
    };
  }
  await Promise.all(Array.from({length:Number(values.jobs)},async () => {
    while (queue.length) {
      const page = await openPage();
      for (let shown = 0,id; shown < STATES_OF_PAGE && (id = queue.shift()); shown++) {
        const errors = await page.show(id);
        if (!errors.length) continue;
        failed.push(id);
        // The page tells the problem of a state in the console too.
        console.log(`FAIL ${id}\n  ${[...new Set(errors)].filter((error, index) => !index || !error.includes(errors[0])).join('\n  ')}`);
        // What is broken in this page must not reach the next state.
        break;
      }
      await page.close();
    }
  }));
  await browser.close();
  console.log(`${count - failed.length} of ${count} states open without an error.`);
  if (failed.length) process.exitCode = 1;
}

if (values.from) for (const file of readdirSync(values.from,{recursive:true,withFileTypes:true})) {
  if (file.isFile()) coverage.add(readFileSync(join(file.parentPath,file.name)));
} else await openStates();
if (values.save) {
  mkdirSync(dirname(values.save),{recursive:true});
  writeFileSync(values.save,coverage.save());
}
if (values.missing || changes) {
  const files = changed ?? readdirSync(root + 'src',{recursive:true}).map(file => file.replaceAll('\\','/')).filter(needsStates),found = [];
  for (const file of files.sort()) {
    if (!existsSync(root + 'src/' + file)) continue;
    const source = read(file),missing = coverage.missing(source) ?? source.split('\n').map((text, index) => ({line:index + 1,text:text.trim()}));
    for (const part of drawing(missing,file.endsWith('.css'))) if ((!changes || changes.get(file).has(part.line)) && !isExcused(source,part.line)) found.push({file,...part});
  }
  for (const {file,line,text} of found) {
    console.log(`src/${file}:${line}: ${text.slice(0,160)}`);
    if (process.env.GITHUB_ACTIONS && changes) console.log(`::error file=src/${file},line=${line}::No state of Circus Prototype shows this`);
  }
  if (changes && found.length) {
    console.log(`No state of Circus Prototype shows ${found.length === 1 ? 'this change' : `these ${found.length} changes`}. Add an entry to src/states/catalog, or write the comment "No state: <reason>" before the line, see docs/states.md.`);
    process.exitCode = 1;
  } else console.log(`${found.length} parts of the interface have no state.`);
}
