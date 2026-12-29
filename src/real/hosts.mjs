// Connects the pages to the agent hosts of this computer and of the machines that Circus Core knows. A message with a
// machine belongs to the host there.
import { Core } from './core.mjs';
import { describeExtensions, findBuiltIn, findExtensions, findServer, readExtension } from './extensions.mjs';
import { AgentHost } from './host.mjs';
import { createPrograms } from './programs.mjs';
import { createServers } from './servers.mjs';

export class AgentHosts {
  #core;
  #here;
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
    this.#here = new AgentHost({core,programs,describe:() => this.#describeExtensions()});
  }
  #describeExtensions() {
    this.#extensions = this.#findExtensions();
    return describeExtensions(this.#extensions);
  }

  /** Adds a page: `send` gets the messages for it. Returns what removes the page. */
  async join(send) {
    const leave = await this.#here.join(send);
    // The user can work on this computer without the list.
    this.#core.machines().then(machines => send({op:'machines',machines}),() => {});
    return leave;
  }

  /** Does what a page asks for. `send` answers only this page. */
  async receive(message, send) {
    const {op,machine} = message;
    if (op === 'open_server' || op === 'close_server') return this.#serve(message,send);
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
    if (!this.#far.has(machine)) this.#far.set(machine,new AgentHost({core:this.#core,machine}));
    return this.#far.get(machine);
  }
}
