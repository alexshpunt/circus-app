// Opens files in the programs of the user. The files are in WSL, the programs are those of Windows. A Linux path gets
// its Windows form for them.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { delimiter, join } from 'node:path';

// Each of them has a command that also opens a file of WSL.
const EDITORS = {'VS Code':'code',Cursor:'cursor',Zed:'zed'};
// Windows runs these instead of showing them. An agent can name such a file, so no press may start it.
const PROGRAMS = /\.(exe|com|bat|cmd|ps1|psm1|js|jse|mjs|vbs|vbe|wsf|wsh|hta|msi|scr|pif|lnk|url|reg|jar|py|pyw|sh|rb|pl|cpl|msc|appref-ms)$/i;
const START_MS = 10_000;

const isIn = (folder,command) => existsSync(join(folder,command));
const installed = path => Object.keys(EDITORS).filter(name => path.split(delimiter).some(folder => folder && isIn(folder,EDITORS[name])));

const failed = (program, error) => new Error(`Cannot start ${program}: ${error.message}`);
function run(program, args) {
  return new Promise((done,fail) => {
    const child = spawn(program,args,{stdio:['ignore','pipe','ignore'],timeout:START_MS});
    let output = '';
    child.stdout.on('data',part => {output += part});
    child.on('error',error => fail(failed(program,error)));
    child.on('close',() => done(output.trim()));
  });
}
/** Resolves when the program runs. It stays open as long as the user wants, and its exit code says nothing. */
function launch(program, args) {
  return new Promise((done,fail) => {
    const child = spawn(program,args,{stdio:'ignore',detached:true});
    child.on('error',error => fail(failed(program,error)));
    child.on('spawn',() => {
      child.unref();
      done();
    });
  });
}

export function createPrograms({start = launch,read = run,path = process.env.PATH ?? ''} = {}) {
  const windowsPath = file => read('wslpath',['-w',file]);
  return {
    /** What the menu of a file has to know about it. */
    facts:file => ({runs:PROGRAMS.test(file),editors:installed(path)}),
    async open({file,app,line}) {
      if (app) return start(EDITORS[app],line ? ['--goto',`${file}:${line}`] : [file]);
      if (PROGRAMS.test(file)) throw new Error('Windows would run this file instead of showing it');
      return start('explorer.exe',[await windowsPath(file)]);
    },
    async show({file}) {
      // Two arguments: a path with a space gets quotes, and File Explorer does not take them around /select.
      return start('explorer.exe',['/select,',await windowsPath(file)]);
    },
    /** The window of Windows with all programs. */
    async choose({file}) {
      return start('OpenWith.exe',[await windowsPath(file)]);
    }
  };
}
