import { appPreview } from './live.mjs';
import { watchCommits, withCommit } from './committed.mjs';
import { Script } from 'node:vm';
import { createInterface } from 'node:readline';
import { FEED, FOLLOWED } from './checkout.mjs';
import { follow } from './follow.mjs';
import { AgentHosts } from './real/hosts.mjs';
import { createPublisher } from './publisher.mjs';
import { createServers } from './real/servers.mjs';

// A private pipe to the parent process, not a second preview server.
// A line with a string is the page. A line with an object is a message between the chats and the agents.
// A line with an array is a message to the app itself: its name and its value.
createInterface({input:process.stdin}).on('line', receive).on('close', () => process.exit(0));
process.on('exit', () => servers.end());
process.stdout.on('error', () => process.exit(1));
const sendToPages = message => process.stdout.write(JSON.stringify(message) + '\n');
const sendToApp = (name, value) => process.stdout.write(JSON.stringify([name,value]) + '\n');
// The app lets the page reach only these addresses, so it gets them first.
const servers = createServers({tell:addresses => sendToApp('servers',addresses)});
const agents = new AgentHosts({servers});
sendToApp('started',true);
const publisher = FEED && createPublisher({feed:FEED,tell:build => sendToApp('build',build)});

function receive(line) {
  const message = JSON.parse(line);
  if (message.op === 'join') agents.open(sendToPages);
  else if (message.op === 'extension') {
    agents.readExtension(message.address).then(text => sendToApp('extension',{id:message.id,text:text ?? null}));
  }
  else if (message.op === 'check_build') publisher?.retry();
  else agents.receive(message, sendToPages);
}
let previous;
// Compile, but never execute, both documents before replacing the last working page.
function validate(...documents) {
  for (const document of documents) {
    const scripts = [...document.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    if (!scripts.length) throw new Error('Missing script');
    for (const [, script] of scripts) new Script(script);
  }
}

// Agents edit this checkout while the user works in the app. A page from the middle of an edit can fail, so the app
// gets only commits.
async function send() {
  try {
    const html = await withCommit((root, version) => appPreview(validate, root, version, {isDevelopment:!FOLLOWED}));
    if (previous === html) return;
    process.stdout.write(JSON.stringify(html) + '\n');
    previous = html;
  } catch {
    console.error('Cannot assemble the preview. Waiting for the next commit.');
  }
}
let sending = send();
sending.then(() => publisher?.check());
watchCommits(() => { sending = sending.then(send).then(() => publisher?.check()); });
if (FOLLOWED) follow(FOLLOWED);
