// Answers of the simulated shell. The prototype starts no process: every command here has its text ready.
// A line is its text, or {text,tone,wait}. The wait is the time in ms before the line shows.
const folder = '~/dev/lantern-checkout';
const line = (text,tone,wait = 0) => ({text,tone,wait});

const tests = [
  line('> lantern-checkout@2.4.0 test','dim',160),
  line('> node --test','dim'),
  line(''),
  line('✔ charges an order once (4.1ms)','ok',620),
  line('✔ returns the stored payment on a retry (2.8ms)','ok',240),
  line('✔ keeps one key for each order (1.9ms)','ok',210),
  line('✔ reports a declined card (3.4ms)','ok',260),
  line('✔ answers a webhook twice (2.2ms)','ok',230),
  line('ℹ tests 23','dim',320),
  line('ℹ pass 23','dim'),
  line('ℹ fail 0','dim'),
  line('ℹ duration_ms 412.6','dim')
];
const server = [
  line('> lantern-checkout@2.4.0 start','dim',160),
  line('> node src/server.js','dim'),
  line(''),
  line('Listening on http://localhost:3000','ok',520),
  line('GET /checkout 200 12ms','dim',1600),
  line('POST /payments 201 48ms order=1043','dim',1500),
  line('POST /payments 200 3ms order=1043 stored','dim',900)
];
const git = {
  status:['On branch retry-payments','Changes not staged for commit:',line('  modified:   src/payments/charge.js','err'),
    line('  modified:   src/payments/gateway.js','err'),'Untracked files:',line('  test/retry.test.js','err')],
  log:[line('8c1f0a2 Store the payment before the answer','mark'),line('41d7be9 Send one key for each order','mark'),
    line('d0a93c4 Add the fee table','mark')],
  branch:['  main',line('* retry-payments','ok')],
  diff:[' src/payments/charge.js  | 12 +++++++++---',' src/payments/gateway.js |  7 ++++---',
    ' 2 files changed, 13 insertions(+), 6 deletions(-)']
};
const words = ['cat','clear','echo','git','help','ls','npm','pwd'];

function list(files, path = '') {
  const prefix = path.replace(/^\.?\/?|\/$/g,'');
  const inside = files.map(file => file.path).filter(name => !prefix || name.startsWith(prefix + '/'))
    .map(name => name.slice(prefix && prefix.length + 1));
  if (!inside.length) return files.some(file => file.path === prefix) ? [prefix]
    : [line(`ls: cannot access '${path}': No such file or directory`,'err')];
  const names = [...new Set(inside.map(name => name.includes('/') ? name.split('/')[0] + '/' : name))].sort();
  return names.map(name => line(name,name.endsWith('/') ? 'path' : ''));
}
function show(files, path = '') {
  const file = files.find(entry => entry.path === path.replace(/^\.\//,''));
  if (!file) return [line(`cat: ${path || '(no file)'}: No such file or directory`,'err')];
  return file.text ? file.text.replace(/\n$/,'').split('\n') : [line(`cat: ${path}: binary file`,'err')];
}

// Answer the lines of a command. A running one, such as the server, keeps the prompt until Ctrl+C.
function answer(command, files) {
  const [name,...rest] = command.trim().split(/\s+/),argument = rest.join(' ');
  if (name === 'ls') return {lines:list(files,rest.find(word => !word.startsWith('-')))};
  if (name === 'cat') return {lines:show(files,rest[0])};
  if (name === 'pwd') return {lines:[folder]};
  if (name === 'echo') return {lines:[argument.replace(/^(["'])(.*)\1$/,'$2')]};
  if (name === 'git' && git[rest[0]]) return {lines:git[rest[0]]};
  if (name === 'npm' && /^(run )?test$|^t$/.test(argument)) return {lines:tests};
  if (name === 'npm' && /^(run )?(start|dev)$/.test(argument)) return {lines:server,running:true};
  if (name === 'help') return {lines:['This terminal is a simulation. It knows:',
    '  ls, cat FILE, pwd, echo, clear','  git status, git diff, git log, git branch','  npm test, npm start']};
  return {lines:[line(`${name}: this simulation does not know the command. Try help.`,'err')]};
}
// Tab completes a command, or the path after it.
function complete(text, files) {
  const [,before,part] = /^(.*?)(\S*)$/.exec(text);
  const from = before.trim() ? files.map(file => file.path) : words;
  const found = from.filter(word => word.startsWith(part));
  if (!part || !found.length) return text;
  let common = found[0];
  while (!found.every(word => word.startsWith(common))) common = common.slice(0,-1);
  return before + common + (found.length === 1 ? ' ' : '');
}
module.exports = {answer,complete,folder,git,tests};
