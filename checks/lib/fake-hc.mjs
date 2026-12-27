// Plays the command of Circus Core: the host of each machine is a socket next to the command.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const HC = `#!/usr/bin/env node
const { connect } = require('node:net');
const at = process.argv.indexOf('--on'),machine = at < 0 ? 'here' : process.argv[at + 1];
if (process.argv.includes('ls')) return console.log(JSON.stringify({machines:[{name:'far',features:['agents']},{name:'old',features:[]},{name:'new'}]}));
const socket = connect(__dirname + '/' + machine);
socket.on('error',() => {
  console.error(JSON.stringify({error:{kind:'unavailable',message:'No host on ' + machine}}));
  process.exit(5);
}).on('close',() => process.exit());
process.stdin.pipe(socket).pipe(process.stdout);
`;

/** Writes the command into the folder and returns its path. */
export function writeHc(folder) {
  const program = join(folder,'hc');
  writeFileSync(program,HC,{mode:0o755});
  return program;
}
