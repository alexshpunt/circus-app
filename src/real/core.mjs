// The way to the agent host. Circus Core starts it, here or on another machine, and `hc agents connect` passes HTTP/2 to it.
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { createReadStream } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { connect } from 'node:http2';
import { connect as connectSocket, createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buffer, text } from 'node:stream/consumers';
import { pipeline } from 'node:stream/promises';
import { promisify } from 'node:util';

/** The first Circus Core with the agent host that Circus needs. */
export const VERSION = '0.1.23-fork.771.2280';
/** A core with an agent host names it among its features. */
const FEATURE = 'agents';
/** The label of a terminal with the session of the agent in it: {session}. The other agents have none. */
const SESSION_LABELS = {pi:'herdr.pi'};
/** With the usual 64 KB each part of the past would wait for an answer from the other machine. */
const WINDOW_BYTES = 16 * 1024 * 1024;

const run = promisify(execFile);

export class Core {
  #program;
  #version;
  #ready;

  /** program: the command hc. Without it, the one of the user. version: older ones get an update. */
  constructor({program,version = VERSION} = {}) {
    this.#program = program;
    this.#version = version;
  }

  /** Returns [{name, problem}]: the machines that the user added to Circus Core. */
  async machines() {
    const {stdout} = await run(await this.#prepare(),['--json','machine','ls']);
    // What a machine can do is known after its first connection.
    return JSON.parse(stdout).machines.map(({name,features}) =>
      ({name,...(features && !features.includes(FEATURE) && {problem:`Its Circus Core is too old. Run: hc machine update ${name}`})}));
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

  /** Connects to the host of this computer or of a machine. A missing host starts. */
  async connect(machine) {
    const program = await this.#prepare();
    const [ours,theirs] = await createPair();
    const process = spawn(program,['agents','connect',...(machine ? ['--on',machine] : [])],{stdio:[theirs,theirs,'pipe']});
    // The command has its own copy. The connection ends with it.
    theirs.destroy();
    return new Connection(process,ours);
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

  #prepare() {
    this.#ready ??= this.#update().catch(error => {
      this.#ready = undefined;
      throw error;
    });
    return this.#ready;
  }
  /** The terminals and agents work on during an update. */
  async #update() {
    const program = this.#program ?? await findProgram();
    if (this.#version) await run(program,['update','--version',this.#version]).catch(error => { throw new Error(reasonOf(error.stderr) || error.message); });
    return program;
  }
}

/** The Windows app starts this without the profile of the user. The profile can print a greeting first. */
async function findProgram() {
  // An interactive shell takes the terminal of this program and stops it. In a session of its own it has no terminal.
  const shell = spawn(process.env.SHELL ?? '/bin/bash',['-lic','echo; command -v hc'],{detached:true,stdio:['ignore','pipe','ignore']});
  const [output] = await Promise.all([text(shell.stdout),once(shell,'close')]);
  const path = output.trimEnd().split('\n').at(-1);
  if (!path.startsWith('/')) throw new Error('Circus needs Circus Core. Its command hc is not there.');
  return path;
}

/** hc tells an error as JSON or as text. */
function reasonOf(output = '') {
  const last = output.trimEnd().split('\n').at(-1);
  try { return JSON.parse(last).error.message; } catch { return last; }
}

/**
 * Returns the two ends of a connection. HTTP/2 of Node needs a real socket: over the two pipes of a process it can
 * fail an assertion when the process ends during a write, and that error ends this program.
 */
async function createPair() {
  const folder = await mkdtemp(join(tmpdir(),'circus-')),path = join(folder,'pair');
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
