// Plays the command of Circus Core: the host of each machine is a socket next to the command. Files next to it change what it
// does: the update from the web fails with `no-release` and does not end with `slow`, and a core with `no-agents` has no agent
// host. `updates` has a line for each of them, and `brought` has the last core that came as a file. A program of
// `circus exec` really runs, here for each machine.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const HC = `#!/usr/bin/env node
const { appendFileSync,existsSync,readFileSync,writeFileSync } = require('node:fs');
const { connect } = require('node:net');
const { spawnSync } = require('node:child_process');
const at = process.argv.indexOf('--on'),machine = at < 0 ? 'here' : process.argv[at + 1];
if (process.argv.includes('--help')) process.exit(existsSync(__dirname + '/no-agents') ? 2 : 0);
if (process.argv[2] === 'update' && process.argv[3] === '--from') {
  const text = readFileSync(process.argv[4],'utf8');
  if (text === 'older') process.exit(5);
  writeFileSync(__dirname + '/brought',text);
  process.exit();
}
if (process.argv[2] === 'update') {
  appendFileSync(__dirname + '/updates','one\\n');
  if (existsSync(__dirname + '/slow')) return setInterval(() => {},1000);
  if (!existsSync(__dirname + '/no-release')) process.exit();
  console.error(JSON.stringify({error:{kind:'unavailable',message:'cannot download the release'}}));
  process.exit(5);
}
if (process.argv.includes('exec')) {
  const {argv} = process,[program,...words] = argv.slice(argv.indexOf('--') + 1);
  const {status,stdout,stderr} = spawnSync(program,words,{cwd:argv[argv.indexOf('--cwd') + 1]});
  return console.log(JSON.stringify({code:status,stdout:stdout.toString('base64'),stderr:stderr.toString('base64'),timed_out:false}));
}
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
  const program = join(folder,'circus');
  writeFileSync(program,HC,{mode:0o755});
  return program;
}
