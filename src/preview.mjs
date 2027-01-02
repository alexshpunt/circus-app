import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { preview, statesPreview, watchPreview } from './live.mjs';
import { createLiveRoutes } from './real/routes.mjs';
const liveRoutes = createLiveRoutes();
const clients = new Set();
// The port 0 takes a free one.
const wanted = Number(process.env.PORT ?? 41783);
let port;
let revision = randomUUID();
const script = `<script>
const updates = new EventSource('/events');
updates.onmessage = event => { if (event.data !== 'REVISION') location.reload(); };
</script>`;
function notify(client) { client.write(`data: ${revision}\n\n`); }
watchPreview(() => { revision = randomUUID(); clients.forEach(notify); });
setInterval(() => clients.forEach(c => c.write(': alive\n\n')), 15000).unref();
const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!['localhost', '127.0.0.1'].some(h => req.headers.host === `${h}:${port}`)) return res.writeHead(403).end();
  if (await liveRoutes(req, res)) return;
  if (req.method !== 'GET') return res.writeHead(403).end();
  if (req.url === '/events') {
    res.writeHead(200, {'Content-Type':'text/event-stream','X-Accel-Buffering':'no'});
    clients.add(res); notify(res); res.on('close', () => clients.delete(res)); return;
  }
  // ?phone shows the prototype as on a phone, and /phone has it in the sizes of real phones.
  const page = {'/':preview,'/prototype.html':preview,'/states':statesPreview,'/phone':() => readFile(new URL('../tools/phone-sizes.html',import.meta.url),'utf8')}[req.url.split('?')[0]];
  if (!page) return res.writeHead(404).end();
  try {
    const html = await page();
    res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'});
    res.end(html.replace(/<\/body>(?![\s\S]*<\/body>)/, () => script.replace('REVISION', revision) + '</body>'));
  } catch { res.writeHead(503).end('Preview unavailable'); }
}).listen(wanted,'127.0.0.1',() => {
  ({port} = server.address());
  console.log(`http://localhost:${port}/`);
});
// A run of the checks starts it with a channel. It ends with that run, also when the run is killed.
process.once('disconnect',() => process.exit());
