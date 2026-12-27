// Connects the pages to the agent hosts of this computer and of the machines that Circus Core knows. A message with a
// machine belongs to the host there.
import { Core } from './core.mjs';
import { describeExtensions, findExtensions, readExtension } from './extensions.mjs';
import { AgentHost } from './host.mjs';
import { createPrograms } from './programs.mjs';

export class AgentHosts {
  #core;
  #here;
  #far = new Map();
  #findExtensions;
  #extensions = [];

  /** extensions: finds the extensions of the user. */
  constructor({core = new Core(),programs = createPrograms(),extensions = findExtensions} = {}) {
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
    if (op !== 'connect') return this.#hostOf(machine).receive(message,send);
    try {
      await this.#hostOf(machine).join(send);
    } catch (error) {
      send({op:'unavailable',machine,message:error.message});
    }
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
