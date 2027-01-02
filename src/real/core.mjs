// The way to the agent host. Circus Core starts it, here or on another machine, and `circus agents connect` passes HTTP/2 to it.
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { createReadStream } from 'node:fs';
import { access, copyFile, mkdtemp, rename, rm } from 'node:fs/promises';
import { connect } from 'node:http2';
import { connect as connectSocket, createServer } from 'node:net';
import { homedir, tmpdir } from 'node:os';
import { basename, delimiter, join } from 'node:path';
import { buffer, text } from 'node:stream/consumers';
import { pipeline } from 'node:stream/promises';
import { setTimeout as pause } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

/** The first Circus Core with the agent host that Circus needs. */
export const VERSION = '0.1.23-fork.1606.5052';
/** The Circus Core that came with a release of Circus: see Updates.cs and get.ps1. It is there until the core is up to date. */
const BUNDLE = fileURLToPath(new URL('../../core.zip',import.meta.url));
/** A core with an agent host names it among its features. */
const FEATURE = 'agents';
/** The label of a terminal with the session of the agent in it: {session}. The other agents have none. */
const SESSION_LABELS = {pi:'herdr.pi'};
/** The label of a terminal that the user started in a chat: {id, chat}. */
const SHELL_LABEL = 'circus.shell';
/** Circus opens with the core that is there when the update takes longer. The update goes on. */
const PATIENCE_MS = 10000;
/** An older core has no limit for a download that hangs. */
const LIMIT_MS = 10 * 60 * 1000;
/** A program tells in this time what it is. */
const PROBE_MS = 10000;
/** The pause before the next try of a failed update. Each one is twice as long as the one before, up to the last one. */
const REPEAT_MS = 60 * 1000,LAST_REPEAT_MS = 30 * 60 * 1000;
/** The core gives at most 8 MB of an output, and Base64 makes it longer. */
const MOST_OUTPUT = 32 * 1024 * 1024;
/** With the usual 64 KB each part of the past would wait for an answer from the other machine. */
const WINDOW_BYTES = 16 * 1024 * 1024;

const IS_WINDOWS = process.platform === 'win32';
const run = promisify(execFile);

export class Core {
  #program;
  /** Where the core was last. */
  #found;
  #version;
  #bundle;
  #ready;
  #patience;
  #repeat;
  /** The update that runs. */
  #updating;
  /** Why the last update failed. */
  #problem;
  #watchers = new Set();
  /** Ends the pause before the next try. */
  #wake = () => {};

  /**
   * program: the file of Circus Core. Without it, the one of the user. version: older ones get an update.
   * patience: how long the start waits for the update, in ms. repeat: the pause after the first failed one.
   * bundle: the archive with a core that the update takes first.
   */
  constructor({program,version = VERSION,bundle = BUNDLE,patience = PATIENCE_MS,repeat = REPEAT_MS} = {}) {
    this.#program = program;
    this.#version = version;
    this.#bundle = bundle;
    this.#patience = patience;
    this.#repeat = repeat;
  }

  /** Why the core is older than Circus wants, or undefined. */
  get updateProblem() {
    return this.#problem;
  }
  /** watcher gets each change of the problem. */
  watchUpdate(watcher) {
    this.#watchers.add(watcher);
  }
  /** Starts the failed update now and not after the pause. */
  retryUpdate() {
    this.#tellProblem(undefined);
    this.#wake();
  }

  /** Returns [{name, problem}]: the machines that the user added to Circus Core. */
  async machines() {
    const {stdout} = await run(await this.#prepare(),['--json','machine','ls']);
    // What a machine can do is known after its first connection.
    return JSON.parse(stdout).machines.map(({name,features}) =>
      ({name,...(features && !features.includes(FEATURE) && {problem:`Its Circus Core is too old. Run: circus machine update ${name}`})}));
  }

  /** Returns [{session, terminal}]: the sessions that this agent has open in terminals. The chats of Circus are not in it. */
  async openSessions(agent, machine) {
    const label = SESSION_LABELS[agent];
    if (!label) return [];
    const program = await this.#prepare();
    const {stdout} = await run(program,['--json','ls',...(machine ? ['--on',machine] : [])]);
    const terminals = JSON.parse(stdout).terminals.filter(terminal => terminal.agent === agent);
    const found = await Promise.all(terminals.map(async ({address}) => {
      const place = machine && !address.includes('/') ? `${machine}/${address}` : address;
      // A terminal can end in the meantime.
      const answer = await run(program,['--json','get',place]).catch(() => {});
      const told = answer && JSON.parse(answer.stdout).labels?.[label];
      return told && {session:JSON.parse(told).session,terminal:address};
    }));
    return found.filter(Boolean);
  }

  /** Returns the ID of a terminal that the user started in a chat, by its address on the machine. Nothing for any other terminal. */
  async shellAt(terminal, machine) {
    const {stdout} = await run(await this.#prepare(),['--json','get',machine ? `${machine}/${terminal}` : terminal]);
    const told = JSON.parse(stdout).labels?.[SHELL_LABEL];
    return told && JSON.parse(told).id;
  }

  /** Connects to the host of this computer or of a machine. A missing host starts. */
  async connect(machine) {
    const program = await this.#prepare();
    const [ours,theirs] = await createPair();
    const words = ['agents','connect',...(machine ? ['--on',machine] : [])];
    return new Connection(IS_WINDOWS ? relay(program,words,theirs) : give(program,words,theirs),ours);
  }

  /**
   * Runs a program in a folder of this computer or of a machine. Resolves with {code, stdout, stderr, cut}, also when the program failed.
   * `cut` says that only the first 8 MB of the output came.
   */
  async exec(machine, folder, argv) {
    const words = ['--json','exec',...(machine ? ['--on',machine] : []),'--cwd',folder,'--env','LC_ALL=C','--',...argv];
    const {stdout} = await run(await this.#prepare(),words,{maxBuffer:MOST_OUTPUT}).catch(error => {
      throw new Error(reasonOf(error.stderr) || error.message);
    });
    const told = JSON.parse(stdout),decode = bytes => Buffer.from(bytes,'base64').toString();
    if (told.timed_out) throw new Error(`${argv[0]} did not end in time`);
    return {code:told.code ?? 1,stdout:decode(told.stdout),stderr:decode(told.stderr),cut:!!told.truncated};
  }

  /** Copies a file of this computer to a machine. The missing folders appear. */
  async copy(machine, from, to) {
    const process = spawn(await this.#prepare(),['file','write','--on',machine,to],{stdio:['pipe','ignore','pipe']});
    // The command can end before it read the whole file, and its own words say why.
    const sent = pipeline(createReadStream(from),process.stdin).catch(error => error);
    const [said,[code]] = await Promise.all([text(process.stderr),once(process,'close')]);
    if (code) throw new Error(`The file did not get to ${machine}: ${reasonOf(said)}`);
    const error = await sent;
    if (error) throw error;
  }

  /** Returns the program of the core. */
  async #prepare() {
    this.#ready ??= this.#start().catch(error => {
      this.#ready = undefined;
      throw error;
    });
    await this.#ready;
    return this.#find();
  }
  /** An older core moves to its own name when none of its terminals runs, so the program can have another path later. */
  async #find() {
    if (this.#program) return this.#program;
    if (!this.#found || !await exists(this.#found)) this.#found = await findProgram();
    return this.#found;
  }
  /** Without an update the core that is there is enough, if it has the agent host. */
  async #start() {
    await this.#find();
    if (!this.#version) return;
    const update = this.#update();
    const isLate = await Promise.race([update.then(() => false),pause(this.#patience,true,{ref:false})]);
    if (!isLate && !await update) return;
    if (!await hasAgents(await this.#find())) {
      const problem = await update;
      if (problem) throw new Error(problem);
      return;
    }
    this.#finishUpdate(update);
  }
  /** Returns why the update failed, or undefined. The terminals and agents work on meanwhile. */
  #update() {
    this.#updating ??= this.#bringVersion().then(() => {},error =>
      error.killed ? 'The download did not end in time' : reasonOf(error.stderr) || error.message
    ).finally(() => {this.#updating = undefined;});
    return this.#updating;
  }
  async #bringVersion() {
    // It can be damaged or older than the core. Circus Core refuses both, and the download decides then.
    if (await exists(this.#bundle)) await updateFrom(await this.#find(),this.#bundle).catch(() => {});
    await run(await this.#find(),['update','--version',this.#version],{timeout:LIMIT_MS});
    await rm(this.#bundle,{force:true});
  }
  /** Tries until the update works. update: the first try. */
  async #finishUpdate(update) {
    for (let wait = this.#repeat;; wait = Math.min(wait * 2,LAST_REPEAT_MS),update = this.#update()) {
      const problem = await update;
      this.#tellProblem(problem);
      if (!problem) return;
      const {promise,resolve} = Promise.withResolvers(),timer = setTimeout(resolve,wait).unref();
      this.#wake = resolve;
      await promise;
      clearTimeout(timer);
    }
  }
  #tellProblem(problem) {
    if (problem === this.#problem) return;
    this.#problem = problem;
    for (const watcher of this.#watchers) watcher(problem);
  }
}

/** A core from before the agent host does not know this command. */
function hasAgents(program) {
  return run(program,['agents','connect','--help']).then(() => true,() => false);
}

const exists = path => access(path).then(() => true,() => false);

/** Updates the core from an archive with another one. The terminals and agents work on. */
async function updateFrom(program, archive) {
  const folder = await mkdtemp(join(tmpdir(),'circus-core-'));
  try {
    // The tar of Windows does not find each path of a user, so it gets only a name. Another tar can be first on PATH.
    await copyFile(archive,join(folder,'core.zip'));
    await run(IS_WINDOWS ? join(process.env.SystemRoot,'System32','tar.exe') : 'tar',['-xf','core.zip'],{cwd:folder});
    // A core from before the command circus takes only a program with the former file name.
    if (await exists(join(folder,PROGRAM))) await rename(join(folder,PROGRAM),join(folder,FORMER));
    await run(program,['update','--from',join(folder,FORMER)],{timeout:LIMIT_MS});
  } finally {
    // A virus scanner can hold a new program for a moment.
    await rm(folder,{recursive:true,force:true,maxRetries:10});
  }
}

/** Starts a command that reads and writes the socket itself. */
function give(program, words, socket) {
  const command = spawn(program,words,{stdio:[socket,socket,'pipe']});
  // The command has its own copy. The connection ends with it.
  socket.destroy();
  return command;
}
/** Circus Core cannot read a pipe of Node on Windows: it is open for overlapped calls. So its bytes go through here. */
function relay(program, words, socket) {
  const command = spawn(program,words,{stdio:'pipe',windowsHide:true});
  // The connection reports the end of the command.
  pipeline(socket,command.stdin).catch(() => {});
  pipeline(command.stdout,socket).catch(() => {});
  socket.resume();
  return command;
}

const ENDING = IS_WINDOWS ? '.exe' : '',PROGRAM = 'circus-core' + ENDING;
/** An older core has this file until it moves, and the archives of older releases have it. An original Herdr Core has the same. */
const FORMER = 'herdr-core' + ENDING;
const MISSING = 'Circus needs Circus Core. It is not on this computer.';

async function isCircusCore(path) {
  if (!await exists(path)) return false;
  if (basename(path) === PROGRAM) return true;
  const ask = word => run(path,[word],{timeout:PROBE_MS}).then(({stdout}) => stdout,() => '');
  return (await ask('--version')).includes('-fork.') || (await ask('__is-circus-core')).trim() === 'circus-core';
}
async function firstCore(paths) {
  for (const path of paths) if (await isCircusCore(path)) return path;
  throw new Error(MISSING);
}

/** Its installer puts it into the first folder. A new PATH reaches only the programs that start after it. */
function findOnWindows() {
  const folders = process.env.PATH.split(delimiter).filter(Boolean);
  return firstCore([PROGRAM,FORMER].flatMap(name =>
    [join(process.env.LOCALAPPDATA,'Programs',basename(name,ENDING)),...folders].map(folder => join(folder,name))));
}

/**
 * Resolves with the path of Circus Core. The Windows app starts this without the profile of the user, and the profile can print a
 * greeting first.
 */
export async function findProgram() {
  if (IS_WINDOWS) return findOnWindows();
  // An interactive shell takes the terminal of this program and stops it. In a session of its own it has no terminal.
  const shell = spawn(process.env.SHELL ?? '/bin/bash',['-lic',`echo; command -v ${PROGRAM}; command -v ${FORMER}`],{detached:true,stdio:['ignore','pipe','ignore']});
  const [output] = await Promise.all([text(shell.stdout),once(shell,'close')]);
  const paths = output.trimEnd().split('\n').slice(-2);
  // The installer puts it there, also when the PATH of the user has not got this folder.
  return firstCore([...paths.filter(path => path.startsWith('/')),join(homedir(),'.local','bin',PROGRAM)]);
}

/** Circus Core tells an error as JSON or as text. */
function reasonOf(output = '') {
  const last = output.trimEnd().split('\n').at(-1);
  try { return JSON.parse(last).error.message; } catch { return last; }
}

/**
 * Returns the two ends of a connection. HTTP/2 of Node needs a real socket: over the two pipes of a process it can
 * fail an assertion when the process ends during a write, and that error ends this program.
 */
async function createPair() {
  const folder = await mkdtemp(join(tmpdir(),'circus-'));
  // Windows has sockets with a name only there. The name of the folder is a new one.
  const path = IS_WINDOWS ? `\\\\.\\pipe\\${basename(folder)}` : join(folder,'pair');
  const server = createServer({pauseOnConnect:true}).listen(path);
  try {
    await once(server,'listening');
    const accepted = once(server,'connection'),ours = connectSocket(path);
    const [theirs] = await accepted;
    return [ours,theirs];
  } finally {
    server.close();
    await rm(folder,{recursive:true});
  }
}

function headersOf(request) {
  return new Promise((resolve,reject) => {
    request.once('response',resolve).on('error',reject).once('close',() => reject(new Error('No answer')));
  });
}

/** The host is not there any more, or the way to it broke. Another connection can work. */
export class LostConnection extends Error {}

/** The host answered that it cannot do this. */
export class Refusal extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

class Connection {
  #process;
  #http;
  #said = '';

  constructor(process, socket) {
    this.#process = process;
    process.stderr.setEncoding('utf8').on('data',part => { this.#said += part; });
    this.#http = connect('http://agents',{createConnection:() => socket,settings:{initialWindowSize:WINDOW_BYTES}});
    this.#http.once('connect',() => this.#http.setLocalWindowSize(WINDOW_BYTES));
    // Each request reports the failure too.
    this.#http.on('error',() => {});
    process.on('error',error => {
      this.#said = error.message;
      this.close();
    });
    process.on('close',() => this.#http.destroy());
    this.#http.on('close',() => process.kill());
  }

  /** Returns {headers, body}: the body is a stream without an end. */
  async open(path, options) {
    return this.#orLost(async () => {
      const body = this.#request(path,options);
      return {headers:await headersOf(body),body};
    });
  }

  /** Returns a stream that goes both ways: more of the request and more of the answer. */
  async exchange(path) {
    const {status,stream} = await this.#orLost(async () => {
      const stream = this.#http.request({':method':'POST',':path':path});
      return {status:(await headersOf(stream))[':status'],stream};
    });
    if (status < 300) return stream;
    // This side of the stream is still open. Without this the refused streams would fill the connection.
    stream.destroy();
    throw new Refusal(status,`The host refused ${path}`);
  }

  /** Returns the value of a JSON answer. */
  async ask(path, options) {
    const answer = await this.text(path,options);
    return answer ? JSON.parse(answer) : undefined;
  }

  /** Returns the answer as it is. */
  async text(path, options) {
    const {status,body} = await this.#answerTo(path,options),answer = body.toString();
    if (status >= 300) throw new Refusal(status,answer);
    return answer;
  }

  /** Returns a part of a file and the size of the whole file. The part is empty after the end. */
  async read(path, from, count) {
    const {status,headers,body} = await this.#answerTo(path,{headers:{range:`bytes=${from}-${from + count - 1}`}});
    const isAfterEnd = status === 416;
    if (status >= 300 && !isAfterEnd) throw new Refusal(status,body.toString());
    return {bytes:isAfterEnd ? Buffer.alloc(0) : body,size:Number(headers['content-range'].split('/')[1])};
  }

  #answerTo(path, options) {
    return this.#orLost(async () => {
      const request = this.#request(path,options);
      // A short answer ends right after its headers. Who reads it only then finds a closed stream.
      const [headers,body] = await Promise.all([headersOf(request),buffer(request)]);
      return {status:headers[':status'],headers,body};
    });
  }

  #request(path, {method = 'GET',body,headers,signal} = {}) {
    const request = this.#http.request({':method':method,':path':path,...(body && {'content-type':'application/json'}),...headers},{signal});
    request.end(body && JSON.stringify(body));
    return request;
  }
  async #orLost(work) {
    try {
      return await work();
    } catch (error) {
      // Who asked does not need the answer any more. The connection goes on.
      if (error.name === 'AbortError') throw error;
      throw await this.#lost(error);
    }
  }

  close() {
    this.#http.destroy();
  }

  /** The command tells the reason right before it ends. */
  async #lost(error) {
    this.close();
    if (this.#process.exitCode === null && this.#process.signalCode === null) await new Promise(resolve => this.#process.once('close',resolve));
    return new LostConnection(reasonOf(this.#said) || error.message);
  }
}
