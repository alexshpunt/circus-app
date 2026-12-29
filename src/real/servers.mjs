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
  /** By the path of the script and its words: {child, address, uses: {the user: its timer}, linger}. */
  const running = new Map();
  let told = [];

  function tellAddresses() {
    const addresses = [];
    for (const {known} of running.values()) if (known) addresses.push(known);
    if (addresses.join() === told.join()) return;
    told = addresses;
    tell(addresses);
  }
  function stop(key, server) {
    if (running.get(key) !== server) return;
    running.delete(key);
    clearTimeout(server.linger);
    for (const timer of server.uses.values()) clearTimeout(timer);
    // A server can have programs of its own.
    try { process.kill(-server.child.pid); } catch { /* It ended by itself. */ }
    tellAddresses();
  }
  function start(key, {script,folder,words,packages}) {
    // The end of its input tells the server that Circus ended without a word.
    const child = spawn(process.execPath,[script,...words],{cwd:folder,detached:true,stdio:['pipe','pipe','pipe'],
      env:{...process.env,...(packages && {CIRCUS_PACKAGES:JSON.stringify(packages)})}});
    const server = {child,uses:new Map()};
    running.set(key,server);
    server.address = new Promise((resolve, reject) => {
      let complaint = '',output = '';
      const fail = reason => {
        reject(new Error([reason,complaint.trim()].filter(Boolean).join(' ')));
        stop(key,server);
      };
      const timer = setTimeout(() => fail('The server of the extension did not start.'),startMs);
      child.stdin.on('error',() => {});
      child.stderr.setEncoding('utf8').on('data',text => {complaint = (complaint + text).slice(-LAST_WORDS)});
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
  function drop(key, server, use) {
    clearTimeout(server.uses.get(use));
    if (!server.uses.delete(use) || server.uses.size) return;
    server.linger = setTimeout(() => stop(key,server),lingerMs);
  }

  return {
    /**
     * words: what the program gets after its name. Other words are another server. use: an ID of the user, the same one
     * to renew its need. packages: the folders of those that the extension needs, by their names. The program gets them as
     * JSON in CIRCUS_PACKAGES. Resolves with the address.
     */
    open({script,folder,words = [],use,packages}) {
      const key = JSON.stringify([script,...words]),server = running.get(key) ?? start(key,{script,folder,words,packages});
      clearTimeout(server.linger);
      clearTimeout(server.uses.get(use));
      server.uses.set(use,setTimeout(() => drop(key,server,use),leaseMs));
      return server.address;
    },
    close(use) {
      for (const [key,server] of [...running]) drop(key,server,use);
    },
    /** Circus ends. */
    end() {
      for (const [key,server] of [...running]) stop(key,server);
    }
  };
}
