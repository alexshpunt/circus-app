import { createInterface } from 'node:readline';
import { AgentHosts } from './real/hosts.mjs';
import { createServers } from './real/servers.mjs';

/**
 * Connects the Windows app, which started this process, with the agents. It is a private pipe, not a second preview server.
 * A line with a string is the page. A line with an object is a message between the chats and the agents.
 * A line with an array is a message to the app itself: its name and its value.
 *
 * checkBuild: the user wants another try of a failed build. Returns what sends a message to the app itself.
 */
export function connectApp({checkBuild} = {}) {
  const sendToPages = message => process.stdout.write(JSON.stringify(message) + '\n');
  const sendToApp = (name, value) => process.stdout.write(JSON.stringify([name,value]) + '\n');
  // The app lets the page reach only these addresses, so it gets them first.
  const servers = createServers({tell:addresses => sendToApp('servers',addresses)});
  const agents = new AgentHosts({servers});

  function receive(line) {
    const message = JSON.parse(line);
    if (message.op === 'join') agents.open(sendToPages);
    else if (message.op === 'extension') {
      agents.readExtension(message.address).then(text => sendToApp('extension',{id:message.id,text:text ?? null}));
    }
    else if (message.op === 'check_build') checkBuild?.();
    else agents.receive(message, sendToPages);
  }
  createInterface({input:process.stdin}).on('line', receive).on('close', () => process.exit(0));
  process.on('exit', () => servers.end());
  process.stdout.on('error', () => process.exit(1));
  sendToApp('started',true);
  return sendToApp;
}
