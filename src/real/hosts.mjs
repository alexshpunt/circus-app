// Connects the pages to the agent hosts of this computer and of the machines that Circus Core knows. A message with a
// machine belongs to the host there.
import { Core } from './core.mjs';
import { describeExtensions, findBuiltIn, findExtensions, findServer, readExtension } from './extensions.mjs';
import { AgentHost } from './host.mjs';
import { createPrograms } from './programs.mjs';
import { createServers } from './servers.mjs';

/** The pause before the next try to connect to this computer. Each one is twice as long, up to the last one. */
const RETRY_MS = 1000,LAST_RETRY_MS = 30000;

export class AgentHosts {
  #core;
  #pages = new Set();
  /** By page without a connection, what starts its next try now. */
  #tries = new Map();
  #here;
  #instructions;
  #far = new Map();
  #findExtensions;
  #extensions = [];
  #builtIn = findBuiltIn();
  #servers;

  /** extensions: finds the extensions of the user. servers: runs those of extensions, see servers.mjs. */
  constructor({core = new Core(),programs = createPrograms(),extensions = findExtensions,servers = createServers()} = {}) {
    this.#servers = servers;
    this.#core = core;
    this.#findExtensions = extensions;
    this.#here = new AgentHost({core,programs,describe:() => this.#describeExtensions(),onInstructions:text => {
      this.#instructions = text;
      for (const host of this.#far.values()) host.shareInstructions(text);
    },onProjects:() => this.#far.forEach(host => host.bringProjects())});
    core.watchUpdate(problem => this.#pages.forEach(send => send({op:'core_update',problem})));
  }
  #describeExtensions() {
    this.#extensions = this.#findExtensions();
    return describeExtensions(this.#extensions);
  }

  /** Adds a page: `send` gets the messages for it. Returns what removes the page. */
  async join(send) {
    const leave = await this.#here.join(send);
    this.#pages.add(send);
    send({op:'core_update',problem:this.#core.updateProblem});
    // The user can work on this computer without the list.
    this.#core.machines().then(machines => send({op:'machines',machines}),() => {});
    return () => {
      this.#pages.delete(send);
      leave();
    };
  }
  /** Joins as soon as this computer has a host. The page hears of each failure. Returns what removes the page. */
  open(send) {
    // The try that runs answers this page too.
    if (this.#tries.has(send)) return this.#tries.get(send)();
    let isWanted = true,leave,wake = () => {};
    this.#tries.set(send,() => wake());
    const connect = async () => {
      for (let wait = RETRY_MS; isWanted; wait = Math.min(wait * 2,LAST_RETRY_MS)) {
        try {
          leave = await this.join(send);
          break;
        } catch (error) {
          send({op:'unavailable',message:error.message});
        }
        await new Promise(resolve => {
          const timer = setTimeout(resolve,wait);
          wake = () => {
            clearTimeout(timer);
            resolve();
          };
        });
      }
      this.#tries.delete(send);
      if (!isWanted) leave?.();
    };
    connect();
    return () => {
      isWanted = false;
      wake();
      leave?.();
    };
  }

  /** Does what a page asks for. `send` answers only this page. */
  async receive(message, send) {
    const {op,machine} = message;
    if (op === 'open_server' || op === 'close_server') return this.#serve(message,send);
    if (op === 'update_core') return this.#core.retryUpdate();
    // This computer connects for a whole page, and only the page that failed asks again.
    if (op === 'connect' && !machine) return this.#tries.forEach(tryNow => tryNow());
    if (op !== 'connect') return this.#hostOf(machine).receive(message,send);
    try {
      await this.#hostOf(machine).join(send);
    } catch (error) {
      send({op:'unavailable',machine,message:error.message});
    }
  }

  /** A server of an extension runs on this computer, also for the files of a chat on another machine. */
  async #serve({op,id,extension,server,words,use}, send) {
    try {
      if (op === 'close_server') this.#servers.close(use);
      send({op:'done',id,result:op === 'open_server' ? await this.#openServer({extension,server,words,use}) : undefined});
    } catch (error) {
      send({op:'error',id,message:error.message});
    }
  }

  async #openServer({extension,server,words,use}) {
    const {script,folder,packages} = await findServer([...this.#builtIn,...this.#extensions],extension,server);
    return this.#servers.open({script,folder,words,use,packages:packages.length ? await this.#here.packagesOf(extension,packages) : undefined});
  }

  /** Returns the text of a file of an extension, or undefined. */
  readExtension(address) {
    return readExtension(this.#extensions,address);
  }

  #hostOf(machine) {
    if (!machine) return this.#here;
    if (!this.#far.has(machine)) {
      const host = new AgentHost({core:this.#core,machine,share:(...wanted) => this.#here.shareProjects(...wanted)});
      host.shareInstructions(this.#instructions);
      this.#far.set(machine,host);
    }
    return this.#far.get(machine);
  }
}
