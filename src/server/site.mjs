import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { asLive, createLiveRoutes, sendHtml } from '../real/routes.mjs';
import { createAccess } from './access.mjs';
import { noKeyPage } from './no-key.mjs';
import { readPage as readOwnPage, VERSION } from './release.mjs';

/** Only the page sends more than this, and it has the key. */
const TICKET_LENGTH = 1000;
const MANIFEST = '/manifest.webmanifest';
const OUTSIDE = /^(https?|mailto):$/;
const HEADERS = {
  'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
  // Another site must not show Circus under its own buttons.
  'Content-Security-Policy':"frame-ancestors 'none'",'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Resource-Policy':'same-origin'
};
const ICON = new URL('icon.svg',import.meta.url);
const compress = promisify(gzip);
const PNG = new URL('icon.png',import.meta.url);

/**
 * The server of Circus for the browsers of this computer, and for other devices after the user lets them in. key and outside: see
 * access.mjs. keepOutside(outside) stores a change. agents: see AgentHosts. openOutside(url) opens an address in the browser of the
 * system. stop() ends the server. Returns an HTTP server that does not listen yet.
 */
export function createSite({key,outside,keepOutside,agents,openOutside,stop,readPage = readOwnPage}) {
  const access = createAccess(key,{outside,keep:keepOutside}),live = createLiveRoutes(agents,access.isOwnPage);
  /** The answers that other devices still read. */
  const far = new Set();
  /** The page that the last browser got: {tag, body}. */
  let compressed;

  async function answer(req, res) {
    for (const [name,value] of Object.entries(HEADERS)) res.setHeader(name,value);
    const {port} = req.socket.address(),route = `${req.method} ${req.url}`,isOutside = access.isOutside(req);
    if (!access.isOwnHost(req,port)) return res.writeHead(403).end();
    // The page itself has nothing private.
    if (route === 'GET /') return sendPage(req,res);
    if (route === 'GET /key') return sendHtml(res,noKeyPage(isOutside));
    if (route === 'GET /icon.svg') return res.writeHead(200,{'Content-Type':'image/svg+xml'}).end(await readFile(ICON));
    if (route === 'GET /icon.png') return res.writeHead(200,{'Content-Type':'image/png'}).end(await readFile(PNG));
    if (req.method === 'GET' && req.url.startsWith(MANIFEST)) return sendManifest(req,res);
    if (route === 'POST /ticket') return takeTicket(req,res);
    // The script of an extension goes into the page by its address, so it has no key. It is code and not a secret.
    const isScript = req.method === 'GET' && req.url.startsWith('/extensions/') && req.headers['sec-fetch-site'] === 'same-origin';
    if (!isScript && !access.hasKey(req)) return res.writeHead(401).end();
    if (!isOutside && route === 'POST /tickets') return sendJson(res,{ticket:access.issueTicket(),version:VERSION});
    if (req.method !== 'GET' && !access.isOwnPage(req)) return res.writeHead(403).end();
    // Only this computer decides about the server.
    if (!isOutside && route === 'POST /stop') return res.writeHead(204).end(stop);
    if (!isOutside && route === 'POST /outside') return changeOutside(req,res);
    if (!isOutside && route === 'POST /live/outside') return openLink(req,res);
    if (isOutside) {
      far.add(res);
      res.on('close',() => far.delete(res));
    }
    if (!await live(req,res)) res.writeHead(404).end();
  }
  // It has about 9 MB, and a phone can be far away. So it goes there compressed, and only again after a change.
  async function sendPage(req, res) {
    const html = asLive(await readPage()),tag = `"${createHash('sha256').update(html).digest('base64url')}"`;
    res.setHeader('Cache-Control','no-cache').setHeader('ETag',tag).setHeader('Vary','Accept-Encoding');
    if (req.headers['if-none-match'] === tag) return res.writeHead(304).end();
    if (!/\bgzip\b/.test(req.headers['accept-encoding'])) return sendHtml(res,html);
    if (compressed?.tag !== tag) compressed = {tag,body:await compress(html)};
    res.setHeader('Content-Encoding','gzip');
    sendHtml(res,compressed.body);
  }
  async function takeTicket(req, res) {
    if (!access.isOwnPage(req)) return res.writeHead(403).end();
    const found = access.redeem(req,(await readJson(req,TICKET_LENGTH))?.ticket,deviceOf(req));
    if (found) sendJson(res,{key:found});
    else res.writeHead(401).end();
  }
  /** Lets other devices in at an address and answers with the code for the next one. Without an address all of them lose the access. */
  async function changeOutside(req, res) {
    const address = (await readJson(req,TICKET_LENGTH))?.address;
    if (address) {
      access.open(new URL(address).origin);
      return sendJson(res,{code:access.issueCode()});
    }
    access.close();
    for (const each of far) each.destroy();
    res.writeHead(204).end();
  }
  // An installed page has a storage of its own on a phone, without the key of the browser. So its first address has the key.
  function sendManifest(req, res) {
    const told = new URL(req.url,'http://localhost').searchParams.get('key');
    res.writeHead(200,{'Content-Type':'application/manifest+json'}).end(JSON.stringify({
      name:'Circus',short_name:'Circus',id:'/',scope:'/',start_url:told && access.isDevice(told) ? '/#key=' + told : '/',
      display:'standalone',background_color:'#fbf3e4',theme_color:'#fbf3e4',
      icons:['any','maskable'].map(purpose => ({src:'/icon.png',sizes:'512x512',type:'image/png',purpose}))
    }));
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
/** What the browser tells about its device. */
const deviceOf = ({headers}) => headers['user-agent']?.match(/iPhone|iPad|Android|Windows|Macintosh|Linux/)?.[0] ?? 'Device';
function sendJson(res, value) {
  res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(value));
}
/** Resolves with undefined for a text that is too long or no JSON. */
async function readJson(req, limit = Infinity) {
  let body = '';
  for await (const part of req.setEncoding('utf8')) if ((body += part).length > limit) return;
  try { return JSON.parse(body); } catch { /* It is no message of the page. */ }
}
