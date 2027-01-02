import { appPreview, statesPreview } from './live.mjs';
import { watchCommits, withCommit } from './committed.mjs';
import { Script } from 'node:vm';
import { APP, FEED, FOLLOWED, IS_PROTOTYPE } from './checkout.mjs';
import { follow } from './follow.mjs';
import { connectApp } from './app-pipe.mjs';
import { createPublisher } from './publisher.mjs';

// The program of the app in WSL: it connects the app with the agents, builds the page from the checkout and offers updates.
const sendToApp = connectApp({checkBuild:() => publisher?.retry()});
const publisher = FEED && createPublisher({feed:FEED,tell:build => sendToApp('build',build)});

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
    let commit;
    const html = await withCommit((root, version, name) => {
      commit = name;
      return IS_PROTOTYPE ? statesPreview(validate, root, version) : appPreview(validate, root, version, {isDevelopment:!FOLLOWED});
    });
    if (previous === html) return;
    // The app names the page with it while the page waits for the user.
    sendToApp('page',commit);
    process.stdout.write(JSON.stringify(html) + '\n');
    previous = html;
  } catch {
    console.error('Cannot assemble the preview. Waiting for the next commit.');
  }
}
let sending = send();
sending.then(() => publisher?.check());
watchCommits(() => { sending = sending.then(send).then(() => publisher?.check()); });
if (APP) follow(FOLLOWED || 'develop');
