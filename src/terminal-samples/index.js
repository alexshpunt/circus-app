// The terminals of a chat in the mockup. The real ones come from the core over the agent host, with the same functions.
const programs = require('terminal-samples/programs');
const shell = require('terminal-samples/shell');

const KEPT = 200000,MINUTE = 60000;

/** title, clock: those of the chat. changed(): the list is another one. Returns {list, attach, start, stop, output}. */
module.exports = function createTerminalSamples({title,clock,changed}) {
  let count = 0,isReady = false,scene = 'normal';
  const all = [];
  function add(name, command, run, {minutes = 0,machine = '',exit,lasted = 4000} = {}) {
    const began = clock.now() - minutes * MINUTE,one = {id:'sample-' + ++count,name,command,program:'',machine,began,isRunning:true,canStop:true};
    const screens = new Set(),timers = new Set();
    let past = '',isLost = false;
    const end = code => {
      if (!one.isRunning) return;
      timers.forEach(clearTimeout);
      Object.assign(one,{isRunning:false,end:clock.now()},code === undefined ? {} : {exit:code});
      if (isReady) changed();
    };
    const io = {
      cols:80,rows:24,exit:end,
      out(text) {
        past = (past + text).slice(-KEPT);
        for (const {show} of screens) if (!isLost) show(text);
      },
      after(go, ms) {
        const timer = setTimeout(() => { timers.delete(timer); go(); },ms);
        timers.add(timer);
        return timer;
      }
    };
    const program = run(io);
    all.push(Object.assign(one,{
      text:() => past,
      attach(screen) {
        Object.assign(io,{cols:screen.cols,rows:screen.rows});
        if (past) screen.show(past);
        screens.add(screen);
        if (isLost) screen.lost(true);
        return {
          write:data => { if (one.isRunning && !isLost) program.key(data); },
          resize(cols, rows) { Object.assign(io,{cols,rows}); if (one.isRunning) program.size?.(); },
          focus() {},
          close:() => screens.delete(screen)
        };
      },
      lose(next) {
        if (isLost === next) return;
        isLost = next;
        for (const {lost,show} of screens) {
          lost(isLost);
          if (!isLost) show('\x1bc' + past);
        }
      },
      finish:end
    }));
    if (exit !== undefined) {
      end(exit);
      one.end = began + lasted;
    }
  }
  // One chat of the prototype is enough to show those of an agent.
  if (title === 'Backend') {
    add('dev-server','npm run dev',programs.server,{minutes:26});
    add('unit-tests','npx vitest --watch',programs.tests,{minutes:8});
    add('create-api','npm create api@latest orders-api',programs.question,{minutes:3});
    add('shell','zsh',io => shell(io,['git status','ls']),{minutes:12,machine:'workstation'});
    add('lint','npm run lint',programs.lint,{minutes:9,exit:1});
    add('build','npm run build',programs.build,{minutes:18,exit:0,lasted:2300});
  }
  isReady = true;
  // A check chooses the state.
  new BroadcastChannel('circus-terminal-samples').addEventListener('message',({data}) => { if (data.scene && data.scene !== scene) setScene(data.scene); });
  function setScene(name) {
    scene = name;
    all.forEach(one => one.lose(name === 'lost' && one.isRunning));
    changed();
  }
  const find = id => all.find(one => one.id === id);
  /** The lowest number that no other terminal of the user has. */
  function freeName() {
    const taken = all.filter(({isOwn}) => isOwn).map(({name}) => name);
    let name = 'Terminal';
    for (let number = 2; taken.includes(name); number++) name = 'Terminal ' + number;
    return name;
  }
  return {
    async start(id) {
      await new Promise(done => setTimeout(done,300));
      if (scene === 'fault') throw new Error('Circus Core does not run.');
      if (find(id)) return;
      add(freeName(),'',shell);
      Object.assign(all.at(-1),{id,isOwn:true});
      changed();
    },
    list() {
      const shown = all.filter(({isOwn,isRunning}) => !isOwn || isRunning);
      const own = scene === 'empty' ? [] : shown.map(one => scene === 'watch' ? {...one,readOnly:true} : one);
      return own.filter(({isRunning}) => isRunning).concat(own.filter(({isRunning}) => !isRunning));
    },
    attach:(id, options) => find(id).attach(options),
    output:async id => find(id).text(),
    async stop(id) {
      await new Promise(done => setTimeout(done,600));
      if (scene === 'fault') throw new Error('The agent did not answer in 10 s.');
      find(id).finish();
    }
  };
};
