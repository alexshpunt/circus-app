// Opens files in the programs of the user, which are those of Windows. A file in WSL gets its Windows path for them.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { realpath } from 'node:fs/promises';
import { delimiter, join, win32 } from 'node:path';
import names from '../links/names.js';

// Each of them has a command that also opens a file of WSL.
const EDITORS = {'VS Code':'code',Cursor:'cursor',Zed:'zed'};
// On Windows the command is a script, which Node cannot start without a shell. So its program starts, which is above the
// folder of the script on the PATH.
const EDITORS_OF_WINDOWS = {'VS Code':['../Code.exe'],Cursor:['../../../Cursor.exe','../Cursor.exe'],Zed:['zed.exe','../Zed.exe']};
// Windows runs these instead of showing them. An agent can name such a file, so no press may start it.
const PROGRAMS = /\.(exe|com|bat|cmd|ps1|psm1|js|jse|mjs|vbs|vbe|wsf|wsh|hta|msi|scr|pif|lnk|url|reg|jar|py|pyw|sh|rb|pl|cpl|msc|appref-ms)$/i;
const START_MS = 10_000;

/** Returns the programs by the names of the editors that are on the PATH. */
function findEditors(path, isWindows) {
  const folders = path.split(delimiter).filter(Boolean),find = files => folders.flatMap(folder => files.map(file => join(folder,file))).find(existsSync);
  return Object.fromEntries(Object.entries(isWindows ? EDITORS_OF_WINDOWS : EDITORS).flatMap(([name,files]) => {
    const program = find([files].flat());
    return program ? [[name,isWindows ? program : EDITORS[name]]] : [];
  }));
}

const failed = (program, error) => new Error(`Cannot start ${program}: ${error.message}`);
function run(program, args) {
  return new Promise((done,fail) => {
    const child = spawn(program,args,{stdio:['ignore','pipe','ignore'],timeout:START_MS,windowsHide:true});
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

// Windows itself has to say whether a type has a program: the registry keys alone do not tell it for every type.
// An agent can name the file, so its extension goes into the script only encoded.
const associationScript = extension => `
$shell = Add-Type -PassThru -Namespace Circus -Name Shell -MemberDefinition '[DllImport("shlwapi.dll", CharSet=CharSet.Unicode)] public static extern int AssocQueryString(int flags, int what, string file, string verb, System.Text.StringBuilder text, ref int length);'
$extension = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${Buffer.from(extension).toString('base64')}'))
$IgnoreUnknown = 0x400; $ProgId = 20; $NoAssociation = 0x80070483
$length = 1024
$answer = $shell::AssocQueryString($IgnoreUnknown, $ProgId, $extension, $null, (New-Object Text.StringBuilder $length), [ref]$length)
if ($answer -eq $NoAssociation) { 'none' } else { 'known' }`;

/** isWindows: the files are on Windows too, and not in WSL. */
export function createPrograms({start = launch,read = run,path = process.env.PATH ?? '',isWindows = process.platform === 'win32'} = {}) {
  // Of a link this is the path of its target.
  const windowsPath = file => isWindows ? realpath(file) : read('wslpath',['-w',file]);
  const editors = () => findEditors(path,isWindows);
  function edit(editor,{file,line}) {
    // One that is gone meanwhile says so when it starts.
    const program = editors()[editor] ?? EDITORS[editor],name = names.shown(file);
    // Zed takes the line without a word before it.
    return start(program,line ? [...editor === 'Zed' ? [] : ['--goto'],`${name}:${line}`] : [name]);
  }
  async function hasProgram(file) {
    const extension = win32.basename(file).match(/\.[^.]+$/)?.[0];
    if (!extension) return false;
    const script = Buffer.from(associationScript(extension),'utf16le').toString('base64');
    return await read('powershell.exe',['-NoProfile','-NonInteractive','-EncodedCommand',script]) !== 'none';
  }
  return {
    /** What the menu of a file has to know about it. */
    facts:file => ({runs:PROGRAMS.test(file),editors:Object.keys(editors())}),
    /** Without `app` the file opens in its program of Windows. `editor` opens it when Windows has none. */
    async open({file,app,line,editor}) {
      if (app) return edit(app,{file,line});
      // Windows gets the target of a link, so the name of the link does not say what would start.
      const target = await windowsPath(file);
      if ([file,target].some(name => PROGRAMS.test(name))) throw new Error('Windows would run this file instead of showing it');
      if (editor && !await hasProgram(target)) return edit(editor,{file,line});
      return start('explorer.exe',[target]);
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
