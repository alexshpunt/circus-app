// The page with real agents, and its connection with them. The preview has it at /live, next to the simulated page at / for the checks
// and reviews. The server of Circus has it at /, see server/site.mjs.
import { appPreview } from '../live.mjs';
import { AgentHosts } from './hosts.mjs';

const FLAG = '<script>window.circusLive=true</script>';
const KEEP_ALIVE_MS = 15000;

/** Returns the page of the app, see appPreview(), for the connection with real agents. */
export const asLive = page => page.replace('<script',() => FLAG + '<script');
export function sendHtml(res, html) {
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(html);
}

// Another site must not start agents: a browser sends its origin, and JSON needs a permission first.
const isSameOrigin = ({headers:{host,origin}}) => origin === 'http://' + host;

/**
 * Returns a function that answers a request and tells whether the request was for the live page. isOwnPage(req): whether the page of
 * this server sent it.
 */
export function createLiveRoutes(agents = new AgentHosts(), isOwnPage = isSameOrigin) {
  const pages = new Set();
  setInterval(() => pages.forEach(page => page.write(': alive\n\n')),KEEP_ALIVE_MS).unref();

  const writeTo = page => message => page.write(`data: ${JSON.stringify(message)}\n\n`);
  const broadcast = message => pages.forEach(page => writeTo(page)(message));

  async function liveRoutes(req, res) {
    const extension = req.method === 'GET' && req.url.startsWith('/extensions/') && sendExtension;
    const route = extension || {'GET /live':sendPreview,'GET /live/lines':sendLines,'POST /live/messages':takeMessage}[`${req.method} ${req.url}`];
    if (!route) return false;
    await route(req,res);
    return true;
  }
  // This page does not reload after a change of the source: the reload would close the chats.
  async function sendPreview(_, res) {
    sendHtml(res,asLive(await appPreview()));
  }
  async function sendExtension(req, res) {
    const text = await agents.readExtension(req.url);
    res.writeHead(text === undefined ? 404 : 200,{'Content-Type':'text/javascript; charset=utf-8'}).end(text);
  }
  function sendLines(_, res) {
    res.writeHead(200,{'Content-Type':'text/event-stream','X-Accel-Buffering':'no'});
    pages.add(res);
    res.on('close',() => pages.delete(res));
    res.on('close',agents.open(writeTo(res)));
  }
  async function takeMessage(req, res) {
    if (!isOwnPage(req) || req.headers['content-type'] !== 'application/json') return res.writeHead(403).end();
    let body = '';
    for await (const part of req.setEncoding('utf8')) body += part;
    res.writeHead(202).end();
    await agents.receive(JSON.parse(body),broadcast);
  }
  return liveRoutes;
}
