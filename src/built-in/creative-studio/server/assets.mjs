// Tells the window which works the folders have, again after each change: node server/assets.mjs FOLDER…
import {serve} from './serve.mjs';
import {projectsIn,readWorks} from './works.mjs';

// To look at the times never loses a folder that was moved or made again, as a watcher of the system does.
const LOOK_EVERY = 1000; // ms
// To search all folders for new projects takes a second for 40,000 of them, so it runs for a twentieth of the time at most.
const SEARCH_EVERY = 10000; // ms
const REST = 19;
const WINDOW = /^(https:\/\/runner\.invalid|http:\/\/(localhost|127\.0\.0\.1):\d+)$/;
const folders = process.argv.slice(2),readers = new Set();
let told,inside = [],isComplete = false;

async function look() {
  const now = JSON.stringify({...await readWorks(folders,inside),isComplete});
  if (now === told) return;
  told = now;
  for (const reader of readers) tell(reader);
}
const tell = reader => reader.write(`data: ${told}\n\n`);

const {announce} = await serve(({headers:{origin}}, response) => {
  if (!WINDOW.test(origin)) return response.writeHead(403).end();
  response.writeHead(200,{'Content-Type':'text/event-stream','Access-Control-Allow-Origin':origin});
  readers.add(response);
  response.on('close',() => readers.delete(response));
  tell(response);
});
await look();
announce();
(async function lookAgain() {
  if (readers.size) await look();
  setTimeout(lookAgain,LOOK_EVERY);
})();
(async function searchAgain() {
  const start = performance.now();
  if (readers.size || !isComplete) {
    inside = await projectsIn(folders);
    isComplete = true;
  }
  setTimeout(searchAgain,Math.max(SEARCH_EVERY,REST * (performance.now() - start)));
})();
