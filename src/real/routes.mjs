// The page with real agents at /live. The page at / stays simulated: the checks and reviews use it.
import { appPreview } from '../live.mjs';
import { AgentHosts } from './hosts.mjs';

const agents = new AgentHosts();
const pages = new Set();
const FLAG = '<script>window.circusLive=true</script>';
const KEEP_ALIVE_MS = 15000;

setInterval(() => pages.forEach(page => page.write(': alive\n\n')),KEEP_ALIVE_MS).unref();

const writeTo = page => message => page.write(`data: ${JSON.stringify(message)}\n\n`);
const broadcast = message => pages.forEach(page => writeTo(page)(message));

/** Returns whether the request was for the live page. */
export async function liveRoutes(req, res) {
  const extension = req.method === 'GET' && req.url.startsWith('/extensions/') && sendExtension;
  const route = extension || {'GET /live':sendPage,'GET /live/lines':sendLines,'POST /live/messages':takeMessage}[`${req.method} ${req.url}`];
  if (!route) return false;
  await route(req,res);
  return true;
}
// This page does not reload after a change of the source: the reload would close the chats.
async function sendPage(_, res) {
  const html = await appPreview();
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(html.replace('<script',() => FLAG + '<script'));
}
async function sendExtension(req, res) {
  const text = await agents.readExtension(req.url);
  res.writeHead(text === undefined ? 404 : 200,{'Content-Type':'text/javascript; charset=utf-8'}).end(text);
}
async function sendLines(_, res) {
  res.writeHead(200,{'Content-Type':'text/event-stream','X-Accel-Buffering':'no'});
  pages.add(res);
  res.on('close',() => pages.delete(res));
  try {
    const leave = await agents.join(writeTo(res));
    res.on('close',leave);
  } catch (error) {
    writeTo(res)({op:'unavailable',message:error.message});
  }
}
// Another site must not start agents: a browser sends its origin, and JSON needs a permission first.
async function takeMessage(req, res) {
  const own = req.headers.origin === `http://${req.headers.host}`;
  if (!own || req.headers['content-type'] !== 'application/json') return res.writeHead(403).end();
  let body = '';
  for await (const part of req.setEncoding('utf8')) body += part;
  res.writeHead(202).end();
  await agents.receive(JSON.parse(body),broadcast);
}
