// A page works in a terminal of an agent, and the connection breaks meanwhile.
// Run: node --test checks/terminal-stream.test.mjs
// With HC=/path/to/circus and --test-force-exit it also runs with this Circus Core, in a session of its own.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http2';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after } from 'node:test';
import { createAttachments } from '../src/real/attachments.mjs';
import { Core } from '../src/real/core.mjs';
import { AgentHosts } from '../src/real/hosts.mjs';
import { writeHc } from './lib/fake-hc.mjs';
import { load } from './load-modules.mjs';

const LIMIT_MS = 20000;
const DATA = 0,CREDIT = 1,CLOSE = 2,RESIZE = 3,FOCUS = 4,AUTOMATIC_INPUT = 6,SIZE_CONTROL = 7;
const link = readFileSync(new URL('../src/real/link.js',import.meta.url),'utf8');
const {connectAgents,connectHost} = new Function('window',link + ';return {connectAgents,connectHost}')({});
const attach = load('real/screens');

const folder = mkdtempSync(join(tmpdir(),'circus-terminal-'));
after(() => rmSync(folder,{recursive:true,force:true}));

const pause = ms => new Promise(done => setTimeout(done,ms));
async function until(check) {
  for (const end = Date.now() + LIMIT_MS; Date.now() < end; await pause(10)) if (check()) return;
  assert.fail('It did not happen in time');
}
/** What the user sees: a screen that starts empty after each clear(). */
function createScreen(link, terminal) {
  const screen = {text:'',losses:0,isRunning:true,isEnded:false,sizes:[]},decoder = new TextDecoder();
  screen.line = attach(link,terminal,{cols:80,rows:24,
    clear() { screen.text = ''; },
    show(bytes) { screen.text += decoder.decode(bytes,{stream:true}); },
    size({cols,rows}) { screen.sizes.push(`${cols}x${rows}`); },
    lost(isLost) { screen.losses += isLost; },
    ended() { screen.isEnded = true; }
  },() => screen.isRunning);
  return screen;
}
const timesOf = (text, part) => text.split(part).length - 1;

function frame(kind, content) {
  const payload = Buffer.from(content),head = Buffer.alloc(5);
  head.writeUInt8(kind);
  head.writeUInt32LE(payload.length,1);
  return Buffer.concat([head,payload]);
}

test('the keys keep their order, the page takes a lot of output, and a lost connection paints the screen again',async () => {
  // Plays the host: the terminal paints what it printed before.
  let printed = 'ready ';
  const received = [],paths = [];
  let screenOf;
  const server = createServer((request,response) => {
    paths.push(request.url);
    if (request.url.startsWith('/terminals/none/')) return response.writeHead(404).end('The terminal is gone');
    screenOf = response;
    request.on('error',() => {}).on('data',bytes => received.push(...bytes));
    response.writeHead(200);
    // In two parts, in the middle of a frame.
    const first = Buffer.concat([frame(SIZE_CONTROL,[80,0,24,0,1]),frame(DATA,printed)]);
    response.write(first.subarray(0,7));
    setTimeout(() => response.write(first.subarray(7)),20);
  });
  await new Promise(done => server.listen(join(folder,'here'),done));
  const core = new Core({program:writeHc(folder),version:''});
  let connection = await core.connect();
  let attachments = createAttachments(path => connection.exchange(path));
  const page = connectHost(message => attachments.receive(message,answer => page.receive(answer)),() => {});

  const screen = createScreen(page.api,'t/1');
  // The panel gets another width before the terminal answers.
  screen.line.resize(100,30);
  await until(() => screen.text === 'ready ' && received.length === 9);
  assert.deepEqual(Buffer.from(received.splice(0)),frame(RESIZE,[100,0,30,0]));
  assert.equal(paths[0],'/terminals/t%2F1/attach?cols=80&rows=24');
  assert.deepEqual(screen.sizes,['80x24']);
  for (const key of 'héllo') screen.line.write(key);
  screen.line.write('\x1b[0n',true);
  screen.line.resize(300,20);
  for (const isFocused of [true,true,false,true]) screen.line.focus(isFocused);
  const wanted = Buffer.concat([...[...'héllo'].map(key => frame(DATA,key)),frame(AUTOMATIC_INPUT,'\x1b[0n'),frame(RESIZE,[44,1,20,0]),
    frame(FOCUS,[1]),frame(FOCUS,[0]),frame(FOCUS,[1])]);
  await until(() => received.length === wanted.length);
  assert.deepEqual(Buffer.from(received),wanted);

  received.length = 0;
  screenOf.write(frame(DATA,'x'.repeat(70000)));
  await until(() => received.length);
  const credit = Buffer.from(received);
  assert.equal(credit[0],CREDIT);
  assert.equal(credit.readUInt32LE(5),70006,'the page tells what it took');

  printed += 'more ';
  received.length = 0;
  connection.close();
  await until(() => screen.losses === 1);
  screen.line.write('nobody expects this later');
  connection = await core.connect();
  await until(() => screen.text === 'ready more ');
  assert.match(paths.at(-1),/cols=300&rows=20/);
  await until(() => received.length);
  assert.deepEqual(Buffer.from(received),frame(FOCUS,[1]),'the new connection learns that the user looks at the terminal');

  // The watcher started again. It tells the page about the agents, and does not know the terminal.
  printed += 'again ';
  attachments = createAttachments(path => connection.exchange(path));
  page.receive({op:'ready',agents:[]});
  await until(() => screen.text === 'ready more again ');

  screenOf.end(frame(CLOSE,'{"reason":"exited","exit_code":0}'));
  await until(() => screen.isEnded);
  const gone = createScreen(page.api,'none');
  gone.isRunning = false;
  await until(() => gone.isEnded);
  assert.equal(gone.losses,0);
  // A host that started again does not know the terminal yet, but the agent says that it runs.
  const unknown = createScreen(page.api,'none');
  await until(() => unknown.losses === 1);
  assert.equal(unknown.isEnded,false);
  unknown.isRunning = false;
  await until(() => unknown.isEnded);
  connection.close();
  server.close();
});

test('a real terminal goes on after a restart of the core, without lost or double text',{skip:!process.env.HC,timeout:3 * LIMIT_MS},async () => {
  const home = join(folder,'home'),{HC} = process.env;
  Object.assign(process.env,{HOME:home,HC_SESSION:'circus-check',HC_SOCKET:'',SHELL:'/bin/bash'});
  for (const name of ['STATE','CONFIG','DATA','CACHE']) process.env[`XDG_${name}_HOME`] = join(home,name);
  delete process.env.HC_TERMINAL_ID;
  delete process.env.HC_SOCKET;
  execFileSync('mkdir',['-p',home]);
  const hc = (...words) => JSON.parse(execFileSync(HC,['--json',...words]) || 'null');
  try {
    const start = (session, script) => hc('run','--bg','--outlive-parent','--label','pi.shell=' + JSON.stringify({
      session,agent:'chat',background:true,started:'2026-01-01T00:00:00Z',command:script
    }),'sh','-c',script);
    const {address} = start('server','echo ready; while read line; do echo "got <$line>"; done');
    // A program that wants to know the focus. It learns from the core that nobody looks at it.
    start('editor',"stty raw -echo; printf '\\033[?1004hopen '; dd bs=1 count=6 2>/dev/null | od -An -c; sleep 60");
    const hosts = new AgentHosts({core:new Core({program:HC,version:''}),extensions:() => []});
    let take;
    const send = message => take(message);
    const agents = connectAgents({listen:receive => {take = receive;},post:message => hosts.receive(message,send)});
    await hosts.join(send);

    // The chat learns of a terminal from the host, so the host knows it before a window asks for it.
    let isKnown = false;
    while (!isKnown) isKnown = await agents.output('server').then(() => true,({message}) => {
      assert.equal(message,'The terminal is gone');
      return pause(50);
    });
    const screen = createScreen(agents,'server');
    await until(() => screen.text.includes('ready'));
    const editor = createScreen(agents,'editor');
    await until(() => editor.text.includes('open'));
    editor.line.focus(true);
    await until(() => /033 +\[ +O +033 +\[ +I/.test(editor.text));
    editor.line.close();
    screen.line.write('first\r');
    await until(() => screen.text.includes('got <first>'));
    hc('server','restart');
    hc('send',address,'second');
    await until(() => screen.losses > 0 && screen.text.includes('got <second>'));
    screen.line.write('third\r');
    await until(() => screen.text.includes('got <third>'));
    for (const text of ['ready','got <first>','got <second>','got <third>']) assert.equal(timesOf(screen.text,text),1,`${text} in ${JSON.stringify(screen.text)}`);
    screen.line.write('\x04');
    await until(() => screen.isEnded);
  } finally {
    hc('server','stop');
  }
});
