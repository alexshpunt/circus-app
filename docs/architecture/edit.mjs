// Open the architecture map in the draw.io editor. Edits save to the pages in map/, and changes of the files show in the editor.
import {createHash} from 'node:crypto';
import {watch} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {text} from 'node:stream/consumers';
import {readMap, writeMap} from './pages.mjs';

const port = Number(process.env.PORT ?? 41785);
const hosts = [`localhost:${port}`, `127.0.0.1:${port}`];
const map = new URL('./map/', import.meta.url);
const page = new URL('./edit.html', import.meta.url);
const settleMs = 150;
const clients = new Set();
let lastWrite = {};
let pending;

function revisionOf(xml) {
  return createHash('sha256').update(xml).digest('hex').slice(0, 16);
}

// The editor writes one long line. One element per line keeps the Git diff readable.
function onePerLine(xml) {
  return xml.replace(/>\s*</g, '>\n<').trimEnd() + '\n';
}

async function announceChange() {
  const revision = revisionOf(await readMap(map));
  const client = lastWrite.revision === revision ? lastWrite.client : undefined;
  for (const response of clients) response.write(`data: ${JSON.stringify({revision, client})}\n\n`);
}

function subscribe(response) {
  response.writeHead(200, {'Content-Type': 'text/event-stream'}).write(': open\n\n');
  clients.add(response);
  response.on('close', () => clients.delete(response));
}

async function sendMap(response) {
  const xml = await readMap(map);
  response.writeHead(200, {'Content-Type': 'application/xml; charset=utf-8', 'X-Revision': revisionOf(xml)}).end(xml);
}

async function saveMap(request, response) {
  const xml = onePerLine(await text(request));
  if (!xml.startsWith('<mxfile')) return response.writeHead(400).end();

  const current = revisionOf(await readMap(map));
  if (request.headers['x-revision'] !== current) return response.writeHead(409).end();

  const revision = revisionOf(await writeMap(map, xml));
  lastWrite = {revision, client: request.headers['x-client']};
  response.writeHead(204, {'X-Revision': revision}).end();
}

async function handle(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  if (!hosts.includes(request.headers.host)) return response.writeHead(403).end();

  const route = `${request.method} ${request.url}`;
  if (route === 'GET /') return response.setHeader('Content-Type', 'text/html; charset=utf-8').end(await readFile(page));
  if (route === 'GET /events') return subscribe(response);
  if (route === 'GET /map') return sendMap(response);
  if (route === 'PUT /map') return saveMap(request, response);
  response.writeHead(404).end();
}

// Watch the folder, because some editors replace the file instead of writing into it.
watch(map, () => {
  clearTimeout(pending);
  pending = setTimeout(() => announceChange().catch(console.error), settleMs);
});

createServer((request, response) => {
  handle(request, response).catch(error => {
    console.error(error);
    if (!response.headersSent) response.writeHead(500);
    response.end();
  });
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}/`));
