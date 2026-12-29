// Runs the servers of extensions: a program of a package that gives the page something from an address of this computer.
// It starts when a window needs it, and it ends when no window does.
import { spawn } from 'node:child_process';

const START_MS = 20000;
/** How long a server waits for the next user, so that a switch between two files does not start it again. */
const LINGER_MS = 10000;
/** A window that closed or started again says nothing. It repeats its need more often than this, see extensions/window.js. */
const LEASE_MS = 300000;
const ADDRESS = /^http:\/\/localhost:\d+$/;
/** The end of what the server wrote about its failure. */
const LAST_WORDS = 500;

/**
 * tell(addresses): the app lets the page reach only these. It gets them before the page knows a new one.
 * Returns {open, close, end}.
 */
export function createServers({tell = () => {},lingerMs = LINGER_MS,leaseMs = LEASE_MS,startMs = START_MS} = {}) {
  /** By the path of the script: {child, address, uses: {the user: its timer}, linger}. */
  const running = new Map();
  let told = [];

  function tellAddresses() {
    const addresses = [];
    for (const {known} of running.values()) if (known) addresses.push(known);
    if (addresses.join() === told.join()) return;
    told = addresses;
    tell(addresses);
  }
  function stop(script, server) {
    if (running.get(script) !== server) return;
    running.delete(script);
    clearTimeout(server.linger);
    for (const timer of server.uses.values()) clearTimeout(timer);
    // A server can have programs of its own.
    try { process.kill(-server.child.pid); } catch { /* It ended by itself. */ }
    tellAddresses();
  }
  function start(script, folder) {
    // The end of its input tells the server that Circus ended without a word.
    const child = spawn(process.execPath,[script],{cwd:folder,detached:true,stdio:['pipe','pipe','pipe']});
    const server = {child,uses:new Map()};
    running.set(script,server);
    server.address = new Promise((resolve, reject) => {
      let words = '',output = '';
      const fail = reason => {
        reject(new Error([reason,words.trim()].filter(Boolean).join(' ')));
        stop(script,server);
      };
      const timer = setTimeout(() => fail('The server of the extension did not start.'),startMs);
      child.stdin.on('error',() => {});
      child.stderr.setEncoding('utf8').on('data',text => {words = (words + text).slice(-LAST_WORDS)});
      child.stdout.setEncoding('utf8').on('data',text => {
        if (server.known) return;
        output += text;
        const end = output.indexOf('\n');
        if (end < 0) return;
        const line = output.slice(0,end).trim();
        if (!ADDRESS.test(line)) return fail(`The first line of the server must be its address, such as http://localhost:4000, and not "${line}".`);
        clearTimeout(timer);
        server.known = line;
        tellAddresses();
        resolve(line);
      });
      child.on('error',error => fail(error.message));
      child.on('exit',() => {
        clearTimeout(timer);
        fail('The server of the extension ended.');
      });
    });
    return server;
  }
  function drop(script, server, use) {
    clearTimeout(server.uses.get(use));
    if (!server.uses.delete(use) || server.uses.size) return;
    server.linger = setTimeout(() => stop(script,server),lingerMs);
  }

  return {
    /** use: an ID of the user, the same one to renew its need. Resolves with the address. */
    open({script,folder,use}) {
      const server = running.get(script) ?? start(script,folder);
      clearTimeout(server.linger);
      clearTimeout(server.uses.get(use));
      server.uses.set(use,setTimeout(() => drop(script,server,use),leaseMs));
      return server.address;
    },
    close(use) {
      for (const [script,server] of [...running]) drop(script,server,use);
    },
    /** Circus ends. */
    end() {
      for (const [script,server] of [...running]) stop(script,server);
    }
  };
}
