import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createLiveRoutes, sendLivePage } from '../real/routes.mjs';
import { createAccess } from './access.mjs';
import { COMMAND, readPage, VERSION } from './release.mjs';

/** Only the page sends more than this, and it has the key. */
const TICKET_LENGTH = 1000;
const OUTSIDE = /^(https?|mailto):$/;
const HEADERS = {
  'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
  // Another site must not show Circus under its own buttons.
  'Content-Security-Policy':"frame-ancestors 'none'",'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Resource-Policy':'same-origin'
};
const ICON = new URL('icon.svg',import.meta.url);
const NO_KEY = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Circus</title><link rel="icon" href="/icon.svg">
<style>:root{color-scheme:light dark}body{max-width:32rem;margin:20vh auto;padding:0 1rem;font:15px/1.5 'Segoe UI',system-ui,sans-serif}</style>
<h1>This browser has no key</h1>
<p>Circus starts agents on this computer, so it opens only with its key. Start the server again in a terminal:
it finds the one that runs, and opens the address with the key.</p>
<pre>${COMMAND}</pre></html>`;

/**
 * The server of Circus for the browsers of this computer. key: see access.mjs. agents: see AgentHosts. openOutside(url) opens an address
 * in the browser of the system. stop() ends the server. Returns an HTTP server that does not listen yet.
 */
export function createSite({key,agents,openOutside,stop}) {
  const access = createAccess(key),live = createLiveRoutes(agents);

  async function answer(req, res) {
    for (const [name,value] of Object.entries(HEADERS)) res.setHeader(name,value);
    const {port} = req.socket.address(),route = `${req.method} ${req.url}`;
    if (!access.isOwnHost(req,port)) return res.writeHead(403).end();
    // The page itself has nothing private.
    if (route === 'GET /') return sendLivePage(res,await readPage());
    if (route === 'GET /key') return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(NO_KEY);
    if (route === 'GET /icon.svg') return res.writeHead(200,{'Content-Type':'image/svg+xml'}).end(await readFile(ICON));
    if (route === 'POST /ticket') return takeTicket(req,res);
    // The script of an extension goes into the page by its address, so it has no key. It is code and not a secret.
    const isScript = req.method === 'GET' && req.url.startsWith('/extensions/') && req.headers['sec-fetch-site'] === 'same-origin';
    if (!isScript && !access.hasKey(req)) return res.writeHead(401).end();
    if (route === 'POST /tickets') return sendJson(res,{ticket:access.issueTicket(),version:VERSION});
    if (req.method !== 'GET' && !access.isOwnPage(req)) return res.writeHead(403).end();
    if (route === 'POST /stop') return res.writeHead(204).end(stop);
    if (route === 'POST /live/outside') return openLink(req,res);
    if (!await live(req,res)) res.writeHead(404).end();
  }
  async function takeTicket(req, res) {
    if (!access.isOwnPage(req)) return res.writeHead(403).end();
    const found = access.redeem((await readJson(req,TICKET_LENGTH))?.ticket);
    if (found) sendJson(res,{key:found});
    else res.writeHead(401).end();
  }
  async function openLink(req, res) {
    const address = URL.parse((await readJson(req))?.url);
    if (!OUTSIDE.test(address?.protocol)) return res.writeHead(400).end();
    await openOutside(address.href);
    res.writeHead(204).end();
  }

  return createServer((req, res) => {
    answer(req,res).catch(error => {
      console.error(error);
      if (res.headersSent) res.destroy();
      else res.writeHead(500).end();
    });
  });
}
function sendJson(res, value) {
  res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(value));
}
/** Resolves with undefined for a text that is too long or no JSON. */
async function readJson(req, limit = Infinity) {
  let body = '';
  for await (const part of req.setEncoding('utf8')) if ((body += part).length > limit) return;
  try { return JSON.parse(body); } catch { /* It is no message of the page. */ }
}
