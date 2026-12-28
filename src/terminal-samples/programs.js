// Imitations of programs for the mockup: a server, a test run, a question and two that ended.
// Each gets io: {out(text), exit(code), every(run, ms), after(run, ms), cols, rows} and returns {key(data), size()}.
const ansi = require('terminal-samples/ansi');
const {bold,dim,red,green,yellow,cyan,magenta,blue,boldGreen,boldCyan,onGreen,onRed,onBlue,up,clearDown,clearLine,clear} = ansi;

const stamp = () => dim(new Date().toLocaleTimeString('en-GB'));
const pick = list => list[Math.floor(Math.random() * list.length)];

function server(io) {
  const files = ['src/cart/Total.tsx','src/cart/Coupon.tsx','src/pages/checkout.tsx','src/styles/theme.css','src/api/orders.ts'];
  const vite = boldCyan('[vite]');
  const change = () => io.out(`${stamp()} ${vite} ${dim('(client)')} ${green('hmr update')} ${dim('/' + pick(files))}\r\n`);
  const request = () => {
    const [verb,path,code,ms] = pick([['GET','/api/orders?page=2',200,12],['GET','/api/cart',200,8],['POST','/api/coupon',422,31],['GET','/api/session',304,3],['POST','/api/orders',201,64]]);
    const paint = code >= 400 ? red : code >= 300 ? yellow : green;
    io.out(`${stamp()} ${magenta('[api]')}  ${verb.padEnd(4)} ${path} ${paint(code)} ${dim(ms + ' ms')}\r\n`);
  };
  const banner = ms => io.out(`\r\n  ${boldGreen('VITE')} ${green('v7.1.2')}  ${dim('ready in')} ${bold(ms)} ms\r\n\r\n`
    + `  ${green('➜')}  ${bold('Local')}:   ${cyan('http://localhost:')}${boldCyan('5173')}${cyan('/')}\r\n`
    + `  ${green('➜')}  ${dim('Network: use')} --host ${dim('to expose')}\r\n`
    + `  ${green('➜')}  ${dim('press')} h + enter ${dim('to show help')}\r\n\r\n`);
  io.out(`${dim('$')} vite --port 5173\r\n`);
  banner(412);
  for (let i = 0; i < 34; i++) (i % 3 ? request : change)();
  io.out(`${stamp()} ${vite} ${red('Internal server error:')} Unexpected token (18:4)\r\n`
    + `  ${cyan('src/cart/Coupon.tsx')}:${yellow('18')}:${yellow('4')}\r\n`
    + `  ${dim('16 |')}    ${magenta('const')} total = ${blue('sum')}(items);\r\n`
    + `  ${dim('17 |')}    ${magenta('return')} (\r\n`
    + `  ${red('18 |')}      <Price value={total} ${red('/')}\r\n`
    + `     ${dim('|')}                           ${red('^')}\r\n`);
  change();
  const work = () => {
    (Math.random() > .4 ? request : change)();
    io.after(work,1200 + Math.random() * 4200);
  };
  io.after(work,1500);
  let line = '';
  return {key(data) {
    if (data === '\x03') return void (io.out('^C\r\n'),io.exit(130));
    if (data !== '\r') {
      line = data === '\x7f' ? line.slice(0,-1) : line + data;
      return io.out(data === '\x7f' ? '\b \b' : data);
    }
    const own = line.trim();
    line = '';
    io.out('\r\n');
    if (own === 'h') io.out(`\r\n  ${bold('Shortcuts')}\r\n${[['r','restart the server'],['u','show server url'],['c','clear console'],['q','quit']]
      .map(([key,does]) => `  ${dim('press')} ${bold(key + ' + enter')} ${dim('to ' + does)}\r\n`).join('')}\r\n`);
    else if (own === 'r') { io.out(`${stamp()} ${vite} server restarted.\r\n`); banner(96); }
    else if (own === 'u') io.out(`  ${green('➜')}  ${bold('Local')}:   ${cyan('http://localhost:5173/')}\r\n`);
    else if (own === 'c') io.out(clear);
    else if (own === 'q') io.exit(0);
  }};
}

function tests(io) {
  const FILES = [['src/cart/total.test.ts',14,38],['src/cart/coupon.test.ts',9,51],['src/api/orders.test.ts',22,184],['src/pages/checkout.test.tsx',17,263],['src/lib/money.test.ts',31,12]];
  const SPIN = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏';
  let isRunning = false;
  function run(why) {
    if (isRunning) return;
    isRunning = true;
    let done = 0,step = 0;
    io.out(`${clear}\r\n ${onBlue(' RERUN ')} ${dim(why)}\r\n\r\n`);
    const waiting = () => FILES.slice(done).map(([file]) => ` ${yellow(SPIN[step % SPIN.length])} ${file} ${dim('queued')}\r\n`).join('');
    io.out(waiting());
    const next = () => {
      const left = FILES.length - done;
      let text = up(left) + clearDown;
      step++;
      if (step % 7 === 0) {
        const [file,count,ms] = FILES[done++];
        text += file.includes('coupon')
          ? ` ${red('❯')} ${file} ${dim('(')}${dim(count + ' tests |')} ${red('1 failed')}${dim(')')} ${dim(ms + 'ms')}\r\n   ${red('✗ refuses a coupon that is over')} ${dim('6ms')}\r\n`
          : ` ${green('✓')} ${file} ${dim('(' + count + ' tests)')} ${dim(ms + 'ms')}\r\n`;
      }
      io.out(text + waiting());
      if (done < FILES.length) return void io.after(next,80);
      isRunning = false;
      const rule = dim('⎯'.repeat(8));
      io.out(`\r\n${rule} ${onRed(' Failed Tests 1 ')} ${rule}\r\n\r\n ${onRed(' FAIL ')} src/cart/coupon.test.ts > refuses a coupon that is over\r\n`
        + ` ${red('AssertionError: expected 422, got 200')}\r\n\r\n   ${green('- Expected')}   ${red('+ Received')}\r\n   ${green('- 422')}\r\n   ${red('+ 200')}\r\n\r\n`
        + `  ${dim('Test Files')}  ${red('1 failed')} ${dim('|')} ${green('4 passed')} ${dim('(5)')}\r\n       ${dim('Tests')}  ${red('1 failed')} ${dim('|')} ${green('92 passed')} ${dim('(93)')}\r\n    ${dim('Duration')}  1.84s\r\n\r\n`
        + ` ${onRed(' FAIL ')} ${red('Tests failed. Watching for file changes...')}\r\n        ${dim('press')} a ${dim('to rerun all,')} ${dim('press')} q ${dim('to quit')}\r\n`);
    };
    io.after(next,80);
  }
  run('src/cart/Coupon.tsx');
  return {key(data) {
    if (data === '\x03' || data === 'q') io.exit(data === 'q' ? 1 : 130);
    else if ('ar\r'.includes(data)) run('all tests');
  }};
}

// A program that asks. The agent often gets stuck here, and the user can answer in its place.
function question(io) {
  const STEPS = [['Which database?',['PostgreSQL','SQLite','MySQL']],['Add authentication?',['Yes, with sessions','Yes, with tokens','No']],['Install the packages now?',['Yes','No']]];
  let at = 0,row = 0,height = 0;
  const bar = dim('│');
  function draw() {
    const [title,options] = STEPS[at];
    io.out(up(height) + clearDown + `${cyan('◆')}  ${bold(title)}\r\n`
      + options.map((option,i) => `${cyan('│')}  ${i === row ? green('●') + ' ' + option : dim('○ ' + option)}\r\n`).join('') + cyan('└') + '\r\n');
    height = options.length + 2;
  }
  function choose() {
    const [title,options] = STEPS[at];
    io.out(up(height) + clearDown + `${green('◇')}  ${title}\r\n${bar}  ${dim(options[row])}\r\n${bar}\r\n`);
    at++;
    row = height = 0;
    if (at < STEPS.length) return draw();
    let left = 12;
    const work = () => {
      io.out(clearLine + (left ? `${magenta('◒◐◓◑'[left % 4])}  Installing packages${'.'.repeat(3 - left % 3)}` : `${green('◇')}  Installed 214 packages\r\n${bar}\r\n${dim('└')}  ${green('Done.')} Next: ${cyan('cd orders-api && npm run dev')}\r\n\r\n`));
      if (left--) io.after(work,160);
      else io.exit(0);
    };
    work();
  }
  io.out(`\r\n${dim('┌')}  ${onBlue(' create-api ')}\r\n${bar}\r\n${green('◇')}  Project name\r\n${bar}  ${dim('orders-api')}\r\n${bar}\r\n`);
  draw();
  return {key(data) {
    if (at >= STEPS.length) return;
    const count = STEPS[at][1].length;
    if (data === '\x03') { io.out(red('Canceled') + '\r\n'); io.exit(130); }
    else if (['\x1b[A','\x1bOA','k'].includes(data)) { row = (row + count - 1) % count; draw(); }
    else if (['\x1b[B','\x1bOB','j','\t'].includes(data)) { row = (row + 1) % count; draw(); }
    else if (data === '\r') choose();
  }};
}

function lint(io) {
  io.out(`${dim('$')} eslint src --max-warnings 0\r\n\r\n\x1b[4m/work/shop/src/cart/Coupon.tsx\x1b[0m\r\n`
    + `  ${dim('18:4 ')}  ${red('error')}    Parsing error: '>' expected                 ${dim('typescript')}\r\n`
    + `  ${dim('42:11')}  ${yellow('warning')}  'discount' is assigned but never used       ${dim('no-unused-vars')}\r\n\r\n`
    + `\x1b[4m/work/shop/src/api/orders.ts\x1b[0m\r\n`
    + `  ${dim(' 7:1 ')}  ${yellow('warning')}  Unexpected console statement                 ${dim('no-console')}\r\n\r\n`
    + `${ansi.boldRed('✖ 3 problems (1 error, 2 warnings)')}\r\n\r\n`);
  return {key() {}};
}
function build(io) {
  io.out(`${dim('$')} vite build\r\n${cyan('vite v7.1.2')} ${green('building for production...')}\r\n${green('✓')} 214 modules transformed.\r\n`
    + [['index.html','0.46 kB','0.30 kB',green],['assets/index-B7Yk2.css','18.20 kB','4.12 kB',magenta],['assets/index-Cq8sL.js','214.87 kB','68.31 kB',cyan]]
      .map(([file,size,zip,paint]) => `${dim('dist/')}${paint(file.padEnd(26))}${bold(size.padStart(10))} ${dim('│ gzip: ' + zip)}\r\n`).join('')
    + `${onGreen(' DONE ')} ${green('built in 2.31s')}\r\n`);
  return {key() {}};
}
module.exports = {server,tests,question,lint,build};
