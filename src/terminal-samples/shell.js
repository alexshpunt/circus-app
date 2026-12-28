// An imitation of a shell for the mockup, with a line that can be edited and a monitor over the whole screen.
const {ESC,bold,dim,red,green,yellow,cyan,blue,boldGreen,clear} = require('terminal-samples/ansi');

const FILES = {'README.md':['# Shop','','A small shop: a cart, coupons and orders.','','## Start','','    npm run dev'],
  'package.json':['{','  "name": "shop",','  "scripts": {','    "dev": "vite --port 5173",','    "test": "vitest"','  }','}']};
const HELP = 'ls, cat README.md, git status, git log, colors, htop, echo, clear, exit';
const lines = list => list.map(line => line + '\r\n').join('');
const COMMANDS = {
  ls:() => lines([['src','public','node_modules'].map(name => `${ESC}1;34m${name}${ESC}0m`).join('  ') + '  package.json  README.md  vite.config.ts']),
  pwd:() => lines(['/work/shop']),
  help:() => lines(['Try: ' + HELP]),
  cat:([file]) => lines(FILES[file] ?? [`cat: ${file ?? ''}: No such file or directory`]),
  echo:words => lines([words.join(' ')]),
  colors:() => lines([0,8].map(from => Array.from({length:8},(_,i) => `${ESC}48;5;${from + i}m    ${ESC}0m`).join(''))
    .concat(Array.from({length:3},(_,row) => Array.from({length:32},(_,i) => `${ESC}48;2;${60 + i * 6};${90 + row * 40};${220 - i * 5}m ${ESC}0m`).join('')))),
  git([what]) {
    if (what === 'log') return lines([['4c1e9a2','HEAD -> coupons','Refuse a coupon that is over'],['b80d3f7','','Show the total with the discount'],['91aa0c4','main','Add the orders page']]
      .flatMap(([id,ref,name]) => [`${yellow('* ' + id)}${ref && ` ${yellow('(')}${cyan(ref)}${yellow(')')}`} ${name}`]));
    return lines(['On branch ' + bold('coupons'),'Changes not staged for commit:','        ' + red('modified:   src/cart/Coupon.tsx'),'        ' + red('modified:   src/cart/total.test.ts'),'','Untracked files:','        ' + red('src/cart/Price.tsx')]);
  }
};

function monitor(io, leave) {
  const NAMES = ['node vite --port 5173','node vitest','postgres: writer','redis-server *:6379','esbuild --service','bash','sshd: work'];
  let load = [42,18,63,9],timer;
  const bar = (value,width) => {
    const full = Math.round(width * value / 100),part = (from,to) => '|'.repeat(Math.max(0,Math.min(full,to) - from));
    return green(part(0,width * .5)) + yellow(part(Math.round(width * .5),width * .8)) + red(part(Math.round(width * .8),width)) + ' '.repeat(Math.max(0,width - full));
  };
  function draw() {
    const width = Math.max(8,Math.min(40,Math.floor(io.cols / 2) - 14)),row = text => text + `${ESC}K\r\n`;
    load = load.map(value => Math.max(3,Math.min(97,value + Math.random() * 24 - 12)));
    let text = ESC + 'H';
    for (let i = 0; i < 4; i += 2) text += row([i,i + 1].map(cpu => ` ${cyan(cpu)}[${bar(load[cpu],width)}${dim(load[cpu].toFixed(1).padStart(5) + '%')}]`).join(' '));
    text += row(` ${cyan('Mem')}[${bar(58,width - 2)}${dim('9.2G/16G')}]`) + row('');
    text += row(`${ESC}30;42m${'    PID USER      CPU%  MEM%   TIME+  Command'.padEnd(io.cols).slice(0,io.cols)}${ESC}0m`);
    NAMES.slice(0,Math.max(1,io.rows - 7)).forEach((name,i) => {
      const cells = `  ${String(4120 + i * 37).padStart(5)} work    ${(load[i % 4] / (i + 1)).toFixed(1).padStart(6)}  ${(9.4 / (i + 1)).toFixed(1).padStart(4)}  ${i}:${String(12 + i * 7).padStart(2,'0')}.${i}4  `;
      text += row(i ? cells + green(name.slice(0,Math.max(0,io.cols - cells.length))) : `${ESC}30;46m${(cells + name).padEnd(io.cols).slice(0,io.cols)}${ESC}0m`);
    });
    const keys = [['F1','Help'],['F6','SortBy'],['F9','Kill'],['q','Quit']].map(([key,does]) => `${key}${ESC}30;46m${does.padEnd(7)}${ESC}0m`).join('');
    io.out(text + `${ESC}J${ESC}${io.rows};1H${keys}`);
  }
  io.out(`${ESC}?1049h${ESC}?25l`);
  draw();
  const tick = () => { draw(); timer = io.after(tick,1000); };
  timer = io.after(tick,1000);
  return {size:draw,key(data) {
    if (!['q','\x03','\x1b'].includes(data)) return;
    clearTimeout(timer);
    io.out(`${ESC}?25h${ESC}?1049l`);
    leave();
  }};
}

/** first: the commands that ran in it before. */
module.exports = function shell(io, first = []) {
  const past = [];
  let line = '',at = past.length,app;
  const prompt = () => io.out(`${boldGreen('➜')}  ${ESC}1;36mshop${ESC}0m ${blue('git:(')}${red('coupons')}${blue(')')} ${yellow('✗')} `);
  const replace = next => { io.out('\b \b'.repeat(line.length) + next); line = next; };
  function run(text) {
    const [name,...words] = text.trim().split(/\s+/);
    if (text.trim()) past.push(text);
    at = past.length;
    if (name === 'clear') io.out(clear);
    else if (name === 'exit') return void io.exit(0);
    else if (name === 'htop' || name === 'top') return void (app = monitor(io,() => { app = null; prompt(); }));
    else if (Object.hasOwn(COMMANDS,name)) io.out(COMMANDS[name](words));
    else if (name) io.out(`zsh: command not found: ${name}. In this mockup: ${HELP}\r\n`);
    prompt();
  }
  prompt();
  for (const text of first) { io.out(text + '\r\n'); run(text); }
  function press(data) {
    if (data === '\r') { const own = line; line = ''; io.out('\r\n'); run(own); }
    else if (data === '\x7f') { if (line) { line = line.slice(0,-1); io.out('\b \b'); } }
    else if (data === '\x03') { line = ''; io.out('^C\r\n'); prompt(); }
    else if (data === '\x0c') { io.out(clear); prompt(); io.out(line); }
    else if (data === '\t') { const full = Object.keys(COMMANDS).concat('htop','clear').find(name => line && name.startsWith(line)); if (full) replace(full + ' '); }
    else if (['\x1b[A','\x1bOA'].includes(data)) replace(past[at = Math.max(0,at - 1)] ?? '');
    else if (['\x1b[B','\x1bOB'].includes(data)) replace(past[at = Math.min(past.length,at + 1)] ?? '');
    else if (!data.startsWith('\x1b')) { line += data; io.out(data); }
  }
  return {
    size:() => app?.size(),
    key(data) {
      if (app) return app.key(data);
      // A paste comes as one text.
      if (data.startsWith('\x1b')) return press(data);
      for (const sign of data) press(sign);
    }
  };
};
