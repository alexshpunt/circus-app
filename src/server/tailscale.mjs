// The address of this computer in the private network of Tailscale. `tailscale serve` passes HTTPS from there to the server, which
// listens only here. Tailscale keeps this over a restart of the computer.
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { promisify } from 'node:util';

// A server in WSL can also use the Tailscale of Windows: what listens in WSL is on localhost there too.
const PROGRAMS = ['tailscale','C:/Program Files/Tailscale/tailscale.exe','/mnt/c/Program Files/Tailscale/tailscale.exe','/Applications/Tailscale.app/Contents/MacOS/Tailscale'];
/** Tailscale gives certificates for all ports, and the first one needs no number in the address. */
const PORTS = [443,8443,10443];
const ask = async (program, ...words) => JSON.parse((await promisify(execFile)(program,[...words,'--json'],{windowsHide:true})).stdout);

/** Resolves with the first Tailscale that is connected: {program, name}. */
async function findConnected() {
  for (const program of PROGRAMS) {
    try {
      const {BackendState:state,Self:self} = await ask(program,'status');
      if (state === 'Running' && self.DNSName) return {program,name:self.DNSName.replace(/\.$/,'')};
    } catch { /* It is not here or not connected. */ }
  }
  throw new Error('Tailscale is not connected on this computer. Install it from https://tailscale.com/download, sign in, and run the command again.');
}
/** The user sees what Tailscale tells, such as the address where it wants a permission. */
async function serve(program, ...words) {
  const [code] = await once(spawn(program,['serve',...words],{stdio:['ignore','ignore','inherit'],windowsHide:true}),'exit');
  if (code) throw new Error('Tailscale did not change its settings. On Linux, this lets you do it: sudo tailscale set --operator=$USER');
}
/** Leads an address of the network to a port of this computer. Resolves with the address. It stays the same at each call. */
export async function openAddress(port) {
  const {program,name} = await findConnected(),target = `http://127.0.0.1:${port}`,{Web:web = {},TCP:used = {}} = await ask(program,'serve','status') ?? {};
  // Another program of the user can have an address here.
  const leadsTo = outer => web[`${name}:${outer}`]?.Handlers?.['/']?.Proxy;
  const outer = PORTS.find(each => leadsTo(each) === target) ?? PORTS.find(each => !used[each]);
  if (!outer) throw new Error(`Other programs have the ports ${PORTS.join(', ')} of Tailscale. \`tailscale serve status\` shows them.`);
  if (leadsTo(outer) !== target) await serve(program,'--bg',`--https=${outer}`,target);
  return `https://${name}${outer === 443 ? '' : ':' + outer}`;
}
/** Takes the address away. */
export async function closeAddress(address) {
  const {program} = await findConnected();
  await serve(program,`--https=${new URL(address).port || 443}`,'off');
}
