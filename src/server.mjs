#!/usr/bin/env node
// Circus without the app: a server on this computer that shows the chats in a browser.
import { parseArgs } from 'node:util';
import { AgentHosts } from './real/hosts.mjs';
import { createServers } from './real/servers.mjs';
import { prepareCore } from './server/install-core.mjs';
import { keep, readKept } from './server/kept.mjs';
import { openTab, openWindow } from './server/open-browser.mjs';
import { COMMAND, isNewer, VERSION } from './server/release.mjs';
import { askRunning, closeOutside, openOutside, startInBackground, stopRunning } from './server/running.mjs';
import { drawCode } from './server/qr.mjs';
import { createShortcut, NAME, PLACE, removeShortcut, renewCopy, startAtLogin, stopAtLogin } from './server/shortcut.mjs';
import { createSite } from './server/site.mjs';
import { closeAddress, openAddress } from './server/tailscale.mjs';

const HELP = `Shows Circus in your browser. The agents work on when it stops.

Usage: ${COMMAND} [COMMAND] [OPTIONS]

Commands:
  shortcut           Make a shortcut that opens Circus in a window, also when it does not run yet
  shortcut --remove  Remove the shortcut
  phone              Let a phone or another device in your Tailscale network open Circus, and start it at each login
  phone --off        Take this access away from all devices
  stop               Stop the Circus that runs in the background

Options:
  --window       Open a window without tabs and an address bar. This needs Edge, Chrome or Chromium
  --background   Run without this terminal
  --no-open      Only print the address
  --port <PORT>  The port for this start and the next ones. The open tabs of Circus belong to it
  --version      Print the version
  --help         Print help`;

function readWords() {
  try {
    const {values,positionals} = parseArgs({allowNegative:true,allowPositionals:true,options:{
      window:{type:'boolean'},background:{type:'boolean'},open:{type:'boolean',default:true},port:{type:'string'},
      remove:{type:'boolean'},off:{type:'boolean'},version:{type:'boolean'},help:{type:'boolean'}
    }});
    const [command = 'open',...rest] = positionals;
    if (!Object.hasOwn(COMMANDS,command) || rest.length) throw new Error(`Unknown command: ${positionals.join(' ')}`);
    return {command,options:values};
  } catch (error) {
    fail(`${error.message}\nSee: ${COMMAND} --help`);
  }
}
function fail(message) {
  console.error(message);
  process.exit(1);
}

async function show({key,port},ticket) {
  const address = `http://localhost:${port}/`,more = options.window ? '&window' : '';
  console.log(`Circus with its key: ${address}#key=${key}`);
  if (!options.open) return;
  const isOpen = await (options.window ? openWindow : openTab)(`${address}#ticket=${ticket}${more}`);
  if (isOpen) return;
  console.log(options.window ? 'Edge, Chrome or Chromium did not start. Open the address above in your browser.' : 'The browser did not start. Open the address above.');
}
function serve(kept) {
  const servers = createServers(),stop = () => process.exit();
  let own = kept;
  const keepOutside = outside => {
    own = {...own,outside};
    keep(own);
  };
  const site = createSite({...kept,keepOutside,agents:new AgentHosts({servers}),openOutside:openTab,stop});
  site.on('error',error => fail(error.code === 'EADDRINUSE' ? `Another program has the port ${kept.port}. Choose one with --port.` : error.message));
  site.listen(kept.port,'127.0.0.1',async () => {
    // The port 0 takes a free one.
    own = {...own,port:site.address().port};
    keep(own);
    await show(own,(await askRunning(own)).ticket);
    console.log('Stop it with Ctrl+C. The agents work on.');
  });
  process.on('exit',() => servers.end());
  for (const signal of ['SIGINT','SIGTERM','SIGHUP']) process.on(signal,stop);
}

async function open() {
  const kept = readKept(),port = options.port && Number(options.port),running = await askRunning(kept);
  const isOld = running && isNewer(VERSION,running.version);
  if (running && !isOld && (!port || port === kept.port)) return show(kept,running.ticket);
  const problem = await prepareCore();
  // Without a terminal nobody reads it. The page tells it then.
  if (problem && process.stdout.isTTY) fail(problem);
  if (isOld) await stopRunning(kept);
  renewCopy();
  if (!options.background) return serve({...kept,...port !== undefined && {port}});
  const started = await startInBackground(process.argv[1],port === undefined ? [] : ['--port',options.port]);
  if (!started) fail('Circus did not start.');
  await show(started.kept,started.running.ticket);
}
async function shortcut() {
  if (options.remove) {
    if (!await removeShortcut()) fail('The shortcut is still there.');
    return console.log('The shortcut is gone.');
  }
  const problem = await prepareCore();
  if (problem) fail(problem);
  if (!await createShortcut()) fail('The shortcut could not be made on this computer.');
  console.log(`The shortcut "${NAME}" is ${PLACE}.`);
}
async function phone() {
  let kept = readKept();
  if (options.off) {
    if (kept.outside) await closeAddress(kept.outside.address);
    // Without a server only the stored access is there.
    if (!await closeOutside(kept)) keep({...kept,outside:undefined});
    await stopAtLogin();
    return console.log('No other device can open Circus now.');
  }
  const problem = await prepareCore();
  if (problem) fail(problem);
  if (!await askRunning(kept)) kept = (await startInBackground(process.argv[1],[]))?.kept ?? fail('Circus did not start.');
  const address = await openAddress(kept.port),code = await openOutside(kept,address),link = `${address}/#ticket=${code}`;
  if (!await startAtLogin()) console.log('Circus could not be set to start at login. Start it yourself after a restart of the computer.');
  console.log(`${drawCode(link) ?? link}

Scan this with a phone that is in your Tailscale network, or open ${address} there and type the code ${code}.
The code works once and for 10 minutes. Then add the page to the home screen: Circus starts from there like an app.
The address stays the same. Run this again for each other device.`);
}
async function stop() {
  console.log(await stopRunning(readKept()) ? 'Circus stopped. The agents work on.' : 'Circus does not run.');
}

const COMMANDS = {open,shortcut,phone,stop};
const {command,options} = readWords();
if (options.help) console.log(HELP);
else if (options.version) console.log(VERSION ?? 'A checkout has no version');
else await COMMANDS[command]().catch(error => fail(error.message));
