// Serve the UI kit and reload it after every change in kit/ or src/.
import {createServer} from 'node:http';
import {watch} from 'node:fs';
import {buildKit} from './build.mjs';

const port = Number(process.env.PORT ?? 41784);
const clients = new Set();
let pending;
function changed() {
  clearTimeout(pending);
  pending = setTimeout(() => clients.forEach(client => client.write('data: reload\n\n')),180);
}
for (const folder of ['./','../src/']) watch(new URL(folder,import.meta.url),{recursive:true},changed);

createServer((request,response) => {
  if (!['localhost','127.0.0.1'].some(name => request.headers.host === name+':'+port)) return response.writeHead(403).end();
  response.setHeader('Cache-Control','no-store');
  if (request.url === '/events') {
    response.writeHead(200,{'Content-Type':'text/event-stream'}).write(': open\n\n');
    clients.add(response);
    return response.on('close',() => clients.delete(response));
  }
  if (request.url !== '/') return response.writeHead(404).end();
  const reload = "<script>new EventSource('/events').onmessage=()=>location.reload()</script>";
  try {
    const page = buildKit();
    response.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(page+reload);
  } catch (error) {
    response.writeHead(503,{'Content-Type':'text/html; charset=utf-8'}).end('<pre>'+String(error).replaceAll('<','&lt;')+'</pre>'+reload);
  }
}).listen(port,'127.0.0.1',() => console.log('http://localhost:'+port+'/'));
