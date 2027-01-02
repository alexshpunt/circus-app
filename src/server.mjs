// Circus without the app: a server on this computer that shows the chats in a browser.
import { parseArgs } from 'node:util';
import { AgentHosts } from './real/hosts.mjs';
import { createServers } from './real/servers.mjs';
import { keep, readKept } from './server/kept.mjs';
import { openTab, openWindow } from './server/open-browser.mjs';
import { createSite } from './server/site.mjs';

const HELP = `Shows Circus in your browser. The agents work on when it stops.

Usage: node src/server.mjs [OPTIONS]

Options:
  --window       Open a window without tabs and an address bar. This needs Edge, Chrome or Chromium
  --no-open      Only print the address
  --port <PORT>  The port for this start and the next ones. The open tabs of Circus belong to it
  --help         Print help`;

const {values:options} = parseArgs({allowNegative:true,options:{
  window:{type:'boolean'},open:{type:'boolean',default:true},port:{type:'string'},help:{type:'boolean'}
}});

/** Asks the server that runs for a ticket. Resolves with nothing if none runs there. */
async function askRunning({key,port}) {
  try {
    const answer = await fetch(`http://127.0.0.1:${port}/tickets`,{method:'POST',headers:{authorization:'Bearer ' + key}});
    if (answer.ok) return (await answer.json()).ticket;
  } catch { /* Nobody listens there. */ }
}
async function show({key,port},ticket) {
  const address = `http://localhost:${port}/`,more = options.window ? '&window' : '';
  console.log(`Circus with its key: ${address}#key=${key}`);
  if (!options.open) return;
  const isOpen = await (options.window ? openWindow : openTab)(`${address}#ticket=${ticket}${more}`);
  if (isOpen) return;
  console.log(options.window ? 'Edge, Chrome or Chromium did not start. Open the address above in your browser.' : 'The browser did not start. Open the address above.');
}
function start(kept) {
  const servers = createServers(),site = createSite({key:kept.key,agents:new AgentHosts({servers}),openOutside:openTab});
  site.on('error',error => {
    console.error(error.code === 'EADDRINUSE' ? `Another program has the port ${kept.port}. Choose one with --port.` : error.message);
    process.exit(1);
  });
  site.listen(kept.port,'127.0.0.1',async () => {
    // The port 0 takes a free one.
    const own = {...kept,port:site.address().port};
    keep(own);
    await show(own,await askRunning(own));
    console.log('Stop it with Ctrl+C. The agents work on.');
  });
  process.on('exit',() => servers.end());
  for (const signal of ['SIGINT','SIGTERM','SIGHUP']) process.on(signal,() => process.exit());
}

if (options.help) console.log(HELP);
else {
  const kept = readKept(),ticket = await askRunning(kept);
  if (ticket && (!options.port || Number(options.port) === kept.port)) await show(kept,ticket);
  else start({...kept,...options.port && {port:Number(options.port)}});
}
