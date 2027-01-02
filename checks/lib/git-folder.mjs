// A temporary Git repository, and its changes as the watcher reads them from a machine.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createChanges } from '../../src/real/changes.mjs';

/** What the agent host answers about a file, and a part of it. */
export function look({path,folder}) {
  const facts = statSync(join(folder,path),{throwIfNoEntry:false});
  return facts ? {kind:facts.isDirectory() ? 'folder' : 'file',path:join(folder,path),size:facts.size,modified:facts.mtimeMs} : null;
}
export const read = ({path,folder,from}) => {
  const bytes = readFileSync(join(folder,path));
  return {data:bytes.subarray(from,from + 1024 * 1024).toString('base64'),size:bytes.length};
};
export const run = (folder,[program,...words]) => {
  const {status,stdout,stderr} = spawnSync(program,words,{cwd:folder,encoding:'utf8',maxBuffer:64 * 1024 * 1024,env:{...process.env,LC_ALL:'C'}});
  return {code:status,stdout,stderr};
};

/** files: the text of each file of the first commit, by its path. Without them the repository has no commit. home: that of the user. */
export function createGitFolder(files,home = '/home/ada') {
  const folder = mkdtempSync(join(tmpdir(),'circus-git-'));
  const git = (...words) => execFileSync('git',['-c','user.name=Ada','-c','user.email=ada@example.com','-c','commit.gpgsign=false',...words],{cwd:folder,encoding:'utf8',stdio:['ignore','pipe','ignore']});
  const own = {
    folder,git,
    write(path,content) {
      mkdirSync(dirname(join(folder,path)),{recursive:true});
      writeFileSync(join(folder,path),content);
    },
    commit() {
      git('add','.');
      git('commit','-qm','Work');
    },
    changes:createChanges({run,look,read,home:() => home}),
    remove:() => rmSync(folder,{recursive:true})
  };
  git('init','-q');
  if (files) {
    for (const [path,content] of Object.entries(files)) own.write(path,content);
    own.commit();
  }
  return own;
}
