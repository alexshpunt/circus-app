// Runs the viewer for the works of a project and shows it at an own address, together with what the page needs from this
// extension: its look and the comments. So a viewer knows nothing about Circus: node server/viewer.mjs FOLDER
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {createServer,request as ask} from 'node:http';
import {join} from 'node:path';
import {serve} from './serve.mjs';
import {projectOf,real} from './works.mjs';

const PARTS = {'/studio/viewer.css':['text/css','parts/circus.css','parts/viewer.css'],'/studio/frame-page.js':['text/javascript','parts/frame-page.js']};
// Circus tells where the viewers are.
const {studio} = JSON.parse(process.env.CIRCUS_PACKAGES);
const folder = real(process.argv[2]),project = await projectOf(folder);
if (project?.folder !== folder) throw new Error(`${process.argv[2]} is not a project of Creative Studio`);

const port = await freePort();
const viewer = spawn(process.execPath,[join(studio,'viewers',project.kind,'server.mjs')],{cwd:folder,env:{...process.env,PORT:port},stdio:['ignore','pipe','inherit']});
viewer.once('exit',code => process.exit(code || 1));
process.once('exit',() => viewer.kill());
// Its first line says that it listens.
await once(viewer.stdout,'data');
viewer.stdout.resume();
const {address,announce} = await serve(async (request, response) => {
  const path = request.url.split('?')[0];
  if (!Object.hasOwn(PARTS,path)) return pass(request,response);
  const [type,...files] = PARTS[path],texts = await Promise.all(files.map(file => readFile(join(import.meta.dirname,file),'utf8')));
  response.writeHead(200,{'Content-Type':type}).end(texts.join(''));
});
announce();

async function freePort() {
  const server = createServer().listen(0,'127.0.0.1');
  await once(server,'listening');
  const {port} = server.address();
  server.close();
  await once(server,'close');
  return port;
}
// The viewer answers only its own page, so it sees its own address.
function pass(request, response) {
  const own = `localhost:${port}`,headers = {...request.headers,host:own};
  if (headers.origin === address) headers.origin = 'http://' + own;
  const asked = ask({host:'127.0.0.1',port,method:request.method,path:request.url,headers},answer => {
    response.writeHead(answer.statusCode,answer.headers);
    answer.pipe(response);
  });
  asked.on('error',() => response.destroy());
  response.on('close',() => asked.destroy());
  request.pipe(asked);
}
