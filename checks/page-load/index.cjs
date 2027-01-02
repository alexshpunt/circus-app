/**
 * How much of a processor the page takes while many agents work. It plays a recording of the chats of this machine, so two
 * versions of the page get the same messages at the same times:
 *
 *   node checks/page-load/index.cjs record .local/load.jsonl    records what the page asks for and hears, for 2 minutes and a half
 *   node checks/page-load/index.cjs play .local/load.jsonl         measures the page of this checkout
 *   node checks/page-load/index.cjs play .local/load.jsonl --open "Fix the cart"   also with this chat on the screen
 *
 * `--profile <file>` saves where the scripts spend their time, and `--trace` prints what the browser itself does. A recording has
 * real chats: keep it in .local/. The page only reads from the real host here, and each request that changes something gets an error.
 */
const {appendFileSync,createReadStream,readFileSync,writeFileSync} = require('node:fs');
const http = require('node:http');
const readline = require('node:readline');
const {chromium} = require('../lib/browser.cjs');
const {openNative} = require('../lib/native.cjs');

// The page loads its chats one after the other in the first part of a recording. A busy machine needs longer for it, so the rest
// comes when the page stopped to grow. It measures only in this rest.
const START = 75,NEW_CHAT = 20,CHAT = 15;
const READS = new Set(['connect','history','page','blocks','search','closed_chats','context','prompts','prompt_changes','chat_in',
  'shell_at','open_sessions','address','output']);
const isRead = ({op,request,message}) => READS.has(op) || op === 'list' && (!request?.method || request.method === 'GET') ||
  op === 'send' && message?.method === 'session/list';
const [mode,file,...rest] = process.argv.slice(2);
const option = name => rest.includes(name) ? rest[rest.indexOf(name) + 1] : undefined;
const pause = seconds => new Promise(done => setTimeout(done,seconds * 1000));
const idOf = request => request.id ?? request.message?.id;
/** The same request of another page has another ID. */
const keyOf = ({id,message,...request}) => JSON.stringify({...request,message:message && {...message,id:undefined}},(_,value) =>
  value && typeof value === 'object' && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).sort()) : value);

const placeOf = ({agent,session}) => agent + ' ' + session;

/** What a page asks goes to ask(request, tell), and open(tell) starts when it listens. */
function serve({open,ask}) {
  const headers = {'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Private-Network':'true'};
  let response;
  const waiting = [],tell = text => response ? response.write(`data: ${text}\n\n`) : waiting.push(text);
  const server = http.createServer(async (req,res) => {
    if (req.method === 'OPTIONS') return res.writeHead(204,headers).end();
    if (req.method === 'GET') {
      res.writeHead(200,{...headers,'Content-Type':'text/event-stream'});
      response = res;
      waiting.splice(0).forEach(tell);
      return open(tell);
    }
    let body = '';
    for await (const part of req) body += part;
    res.writeHead(204,headers).end();
    ask(JSON.parse(body),tell);
  });
  return new Promise(done => server.listen(0,'127.0.0.1',() => done(`http://127.0.0.1:${server.address().port}/`)));
}
async function openPage(url) {
  const browser = await chromium.launch({args:['--disable-web-security','--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests']});
  const page = await browser.newPage({viewport:{width:1600,height:1000}});
  page.on('pageerror',error => console.log('page:',error.message.slice(0,200)));
  await page.addInitScript(url => {
    if (window !== top) return;
    window.toHost = ({type,message}) => {
      if (type === 'agents') fetch(url,{method:'POST',body:JSON.stringify(message)});
      if (type !== 'ready') return;
      new EventSource(url).onmessage = ({data}) => fromApp({type:'agents',message:JSON.parse(data)});
    };
  },url);
  await openNative(page,{agents:true,id:55,kept:[55,56]});
  return {browser,page};
}

async function record() {
  const {AgentHosts} = await import('../../src/real/hosts.mjs'),hosts = new AgentHosts();
  writeFileSync(file,'');
  let began;
  const note = entry => appendFileSync(file,JSON.stringify({at:Date.now() - began,...entry}) + '\n');
  const url = await serve({
    open(tell) {
      began = Date.now();
      hosts.open(message => {
        note({message});
        tell(JSON.stringify(message));
      });
    },
    ask(request,tell) {
      const id = idOf(request);
      if (!isRead(request)) return tell(JSON.stringify({op:'error',id,message:'This page only reads'}));
      const key = keyOf(request);
      hosts.receive(request,message => {
        note({key,message});
        tell(JSON.stringify(message));
      });
    }
  });
  const {browser} = await openPage(url);
  await pause(Number(rest[0] ?? 150));
  await browser.close();
  process.exit(0);
}

/** The time of the main thread of the page by the kind of work, without the work inside of it. */
function sumUp({traceEvents:events}) {
  const names = new Map(events.filter(({name}) => name === 'thread_name').map(({pid,tid,args}) => [`${pid} ${tid}`,args.name]));
  const work = Map.groupBy(events.filter(({ph,pid,tid}) => ph === 'X' && names.get(`${pid} ${tid}`) === 'CrRendererMain'),({pid}) => pid);
  const own = [...work.values()].sort((a,b) => b.length - a.length)[0].sort((a,b) => a.ts - b.ts || b.dur - a.dur);
  const open = [],sums = new Map(),length = (own.at(-1).ts - own[0].ts) / 100;
  const add = (name,time,times) => {
    const sum = sums.get(name) ?? [0,0];
    sums.set(name,[sum[0] + time,sum[1] + times]);
  };
  for (const {name,ts,tdur,dur} of own) {
    while (open.length && open.at(-1).end <= ts) open.pop();
    const time = tdur ?? dur;
    add(name,time,1);
    if (open.length) add(open.at(-1).name,-time,0);
    open.push({name,end:ts + dur});
  }
  for (const [name,[time,times]] of [...sums].sort((a,b) => b[1][0] - a[1][0]).slice(0,22)) console.log(`  ${(time / length).toFixed(1).padStart(5)} %  ${name}, ${times} times`);
}

/** The animations that run, by the document, the element and the properties. Each of them can make the browser draw all the time. */
function motions() {
  const found = {};
  const look = (doc,where) => {
    const roots = [doc,...[...doc.querySelectorAll('*')].map(element => element.shadowRoot).filter(Boolean)];
    for (const motion of new Set(roots.flatMap(root => root.getAnimations()))) {
      if (motion.playState !== 'running') continue;
      const {target,pseudoElement} = motion.effect,names = new Set(motion.effect.getKeyframes().flatMap(Object.keys));
      for (const name of ['offset','computedOffset','easing','composite']) names.delete(name);
      const box = target.getBoundingClientRect();
      const line = [where,target.tagName.toLowerCase() + '.' + (target.getAttribute('class') ?? '').trim().replaceAll(' ','.') + (pseudoElement ?? ''),
        motion.animationName ?? 'script',[...names].join('+'),box.width ? 'seen' : 'without a box'].join(' ');
      found[line] = (found[line] ?? 0) + 1;
    }
    for (const frame of doc.querySelectorAll('iframe')) if (frame.contentDocument) look(frame.contentDocument,frame.hidden || where === 'hidden' ? 'hidden' : 'shown');
  };
  look(document,'window');
  return found;
}

async function play() {
  const answers = new Map(),stream = [],blocks = new Map();
  for await (const text of readline.createInterface({input:createReadStream(file)})) {
    const {at,key,message} = JSON.parse(text);
    if (key === undefined) stream.push({at,text:JSON.stringify(message)});
    else answers.set(key,[...answers.get(key) ?? [],message]);
    if (key?.includes('"op":"blocks"')) for (const chat of message.result ?? []) blocks.set(placeOf(chat),chat);
  }
  const asked = {},count = (name,size = 0) => {
    const entry = asked[name] ??= {times:0,kilobytes:0};
    entry.times++;
    entry.kilobytes += size / 1024;
  };
  let began;
  const loaded = Promise.withResolvers();
  const url = await serve({
    async open(tell) {
      began = Date.now();
      for (const {at,text} of stream) {
        if (at > START * 1000) await loaded.promise;
        const wait = began + at - Date.now();
        if (wait > 0) await pause(wait / 1000);
        tell(text);
      }
      console.log('The recording is over');
    },
    ask(request,tell) {
      // Another version of the page can ask for the messages of other chats together.
      const isKnown = request.op === 'blocks' && request.sessions.every(chat => blocks.has(placeOf(chat)));
      const found = isKnown ? [{op:'done',id:0,result:request.sessions.map(chat => blocks.get(placeOf(chat)))}] : answers.get(keyOf(request)),id = idOf(request);
      if (!found) {
        count(request.op + ' (not in the recording)');
        return tell(JSON.stringify({op:'error',id,message:'Not in the recording'}));
      }
      // The last answer stays for a page that asks more often.
      const message = found.length > 1 ? found.shift() : found[0],text = JSON.stringify(message.id === undefined ? message : {...message,id});
      count(request.op,text.length);
      tell(text);
    }
  });
  const {browser,page} = await openPage(url),cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable',{timeDomain:'threadTicks'});
  const until = second => pause(Math.max(0,began / 1000 + second - Date.now() / 1000));
  const read = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(({name,value}) => [name,value]));
  async function measure(name,seconds) {
    for (const key of Object.keys(asked)) delete asked[key];
    const before = await read(),start = Date.now();
    await pause(seconds);
    const after = await read(),time = (Date.now() - start) / 1000;
    const part = metric => ((after[metric] - before[metric]) / time * 100).toFixed(1).padStart(5);
    console.log(`${name.padEnd(12)} main ${part('TaskDuration')} %  script ${part('ScriptDuration')}  style ${part('RecalcStyleDuration')}  layout ${part('LayoutDuration')}`);
    for (const [op,{times,kilobytes}] of Object.entries(asked)) console.log(`  asked ${op}: ${times} times, ${Math.round(kilobytes)} KB`);
  }
  await until(START);
  const size = () => page.evaluate(() => [...document.querySelectorAll('iframe')].reduce((sum,frame) => sum + frame.contentDocument.getElementsByTagName('*').length,0));
  for (let before = -1,now = await size(); now !== before;) {
    await pause(6);
    [before,now] = [now,await size()];
  }
  began = Date.now() - START * 1000;
  loaded.resolve();
  await pause(2);
  const profile = option('--profile');
  if (profile) {
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.start');
  }
  await measure('New chat',NEW_CHAT);
  if (profile) writeFileSync(profile,JSON.stringify((await cdp.send('Profiler.stop')).profile));
  const trace = async () => {
    if (!rest.includes('--trace')) return;
    await browser.startTracing(page,{categories:['devtools.timeline','blink','cc','v8','toplevel','__metadata','disabled-by-default-devtools.timeline','disabled-by-default-v8.gc']});
    await pause(5);
    sumUp(JSON.parse(await browser.stopTracing()));
    for (const [line,times] of Object.entries(await page.evaluate(motions))) console.log(`  moves: ${line}, ${times} times`);
  };
  await trace();
  const name = option('--open');
  if (name) {
    for (const frame of page.frames()) {
      const row = frame.getByText(name).first();
      if (await row.isVisible().catch(() => false)) {
        await row.click();
        break;
      }
    }
    await until(START + NEW_CHAT + 20);
    await measure('In the chat',CHAT);
    await trace();
  }
  const shot = option('--shot');
  if (shot) await page.screenshot({path:shot});
  const sizes = await page.evaluate(() => [...document.querySelectorAll('iframe')].map(({contentDocument:own}) =>
    [own.getElementsByTagName('*').length,own.querySelectorAll('#activity *').length,own.querySelectorAll('svg').length]));
  const sum = at => sizes.reduce((all,size) => all + size[at],0);
  const processes = await (await browser.newBrowserCDPSession()).send('SystemInfo.getProcessInfo');
  await cdp.send('HeapProfiler.collectGarbage');
  const memory = processes.processInfo.filter(({type}) => type === 'renderer').map(({id}) =>
    Number(/^Pss:\s+(\d+)/m.exec(readFileSync(`/proc/${id}/smaps_rollup`,'utf8'))[1]) / 1024);
  console.log(`${sizes.length} frames, ${sum(0)} elements, ${sum(1)} of them in History, ${sum(2)} drawings, ${Math.round(memory.reduce((a,b) => a + b,0))} MB`);
  await browser.close();
  process.exit(0);
}

({record,play})[mode]?.().catch(error => {
  console.error(error);
  process.exit(1);
}) ?? (console.error('Use: node checks/page-load/index.cjs record|play <file>'),process.exit(2));
