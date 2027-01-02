import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

const TICKET_MS = 60 * 1000,CODE_MS = 10 * 60 * 1000;
/** Without letters and digits that look the same. */
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',CODE_LENGTH = 8;
/** So many wrong codes end the one that is open. */
const MOST_WRONG = 10;
const digest = text => createHash('sha256').update(text).digest();
const same = (one, other) => timingSafeEqual(digest(one),digest(other));
export const createKey = () => randomBytes(32).toString('base64url');
const hashOf = key => digest(key).toString('base64url');

/**
 * Who can use the server. Every program and every site on this computer can reach its port, and the server starts agents. So
 * each request needs the key. A ticket gives the key once and for a short time: the address that the server opens stands in the
 * command of the browser, where other users of the computer can read it.
 *
 * outside: {address, devices: [{name, hash, added}]}, the address for other devices, or nothing while there is none. Each device
 * gets a key of its own for a code. That key counts only at this address, and the key of this computer only here. keep(outside)
 * stores each change.
 */
export function createAccess(key, {outside,keep = () => {}} = {}) {
  const tickets = new Map();
  let wrong = 0;

  const isOutside = ({headers:{host}}) => !!outside && host === new URL(outside.address).host;
  const findDevice = told => outside.devices.find(({hash}) => same(hash,hashOf(told)));
  function change(next) {
    outside = next;
    keep(next);
  }
  function add(ticket, time, give) {
    const timer = setTimeout(() => tickets.delete(ticket),time);
    timer.unref();
    tickets.set(ticket,{give,timer});
    return ticket;
  }
  function addDevice(name) {
    const own = createKey();
    change({...outside,devices:[...outside.devices,{name,hash:hashOf(own),added:new Date().toISOString()}]});
    return own;
  }
  function removeCodes() {
    for (const [ticket,{give}] of tickets) if (give === addDevice) tickets.delete(ticket);
  }
  return {
    isOutside,
    hasKey(req) {
      const told = req.headers.authorization ?? '';
      return isOutside(req) ? !!findDevice(told.slice('Bearer '.length)) : same(told,'Bearer ' + key);
    },
    /** Another site can send a request to this computer, and a name of its own can lead here. Its browser tells both. */
    isOwnHost(req,port) {
      return [`localhost:${port}`,`127.0.0.1:${port}`].includes(req.headers.host) || isOutside(req);
    },
    isOwnPage:req => req.headers.origin === (isOutside(req) ? outside.address : 'http://' + req.headers.host),
    isDevice:told => !!outside && !!findDevice(told),
    issueTicket:() => add(createKey(),TICKET_MS,() => key),
    /** Returns a short ticket that a person can type on another device. */
    issueCode() {
      removeCodes();
      wrong = 0;
      return add(Array.from({length:CODE_LENGTH},() => LETTERS[randomInt(LETTERS.length)]).join(''),CODE_MS,addDevice);
    },
    /** Returns the key for a ticket that nobody used. name: what the device is. */
    redeem(req, ticket, name) {
      const found = tickets.get(ticket);
      // Each of the two kinds is only for its own address.
      if (!found || (found.give === addDevice) !== isOutside(req)) {
        if (++wrong >= MOST_WRONG) removeCodes();
        return;
      }
      clearTimeout(found.timer);
      tickets.delete(ticket);
      return found.give(name);
    },
    /** Other devices can use the server at this address. The devices of the same address stay. */
    open(address) {
      if (outside?.address !== address) change({address,devices:[]});
    },
    /** No other device can use it, also later. */
    close() {
      removeCodes();
      change(undefined);
    }
  };
}
