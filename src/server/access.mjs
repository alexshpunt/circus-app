import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const TICKET_MS = 60000;
const digest = text => createHash('sha256').update(text).digest();
const same = (one, other) => timingSafeEqual(digest(one),digest(other));
export const createKey = () => randomBytes(32).toString('base64url');

/**
 * Who can use the server. Every program and every site on this computer can reach its port, and the server starts agents. So
 * each request needs the key. A ticket gives the key once and for a short time: the address that the server opens stands in the
 * command of the browser, where other users of the computer can read it.
 */
export function createAccess(key) {
  const tickets = new Map();
  return {
    hasKey:req => same(req.headers.authorization ?? '','Bearer ' + key),
    /** Another site can send a request to this computer, and a name of its own can lead here. Its browser tells both. */
    isOwnHost({headers:{host}},port) {
      return [`localhost:${port}`,`127.0.0.1:${port}`].includes(host);
    },
    isOwnPage:({headers:{host,origin}}) => origin === 'http://' + host,
    issueTicket() {
      const ticket = createKey(),timer = setTimeout(() => tickets.delete(ticket),TICKET_MS);
      timer.unref();
      tickets.set(ticket,timer);
      return ticket;
    },
    /** Returns the key for a ticket that nobody used. */
    redeem(ticket) {
      if (!tickets.has(ticket)) return;
      clearTimeout(tickets.get(ticket));
      tickets.delete(ticket);
      return key;
    }
  };
}
