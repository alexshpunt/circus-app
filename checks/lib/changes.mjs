// The changes of a checkout, from Git.
import {execFileSync} from 'node:child_process';
import {lstatSync,readFileSync} from 'node:fs';
import path from 'node:path';

const git = (root,...args) => execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:2 ** 30,stdio:['ignore','pipe','pipe']});

/** The files between two commits, or between a commit and the files on disk, as [{file, text}] for selectChecks(). */
export function readChanges(root,from,to) {
  // Earlier commits have the generated page. Its lines are long, and its sources are in the same change.
  const diff = git(root,'-c','core.quotePath=false','diff','--no-ext-diff','--no-renames','--no-color','--src-prefix=a/','--dst-prefix=b/','-U0',from,...(to ? [to] : []),'--',':(top)',':(exclude,top)prototype.html');
  const changes = diff.split(/^diff --git /m).slice(1).map(part => {
    const [head,...hunks] = part.split(/^@@.*$/m);
    return {file:/^a\/(.*) b\/\1$/m.exec(head)[1],text:hunks.join('').replace(/^(?:[-+]|\\ No newline.*)/gm,'')};
  });
  if (to) return changes;
  // Git also lists a link to a folder, such as node_modules of another checkout, and a repository inside this one.
  const added = git(root,'ls-files','--others','--exclude-standard','-z').split('\0').filter(file => file && lstatSync(path.join(root,file)).isFile());
  return [...changes,...added.map(file => ({file,text:readFileSync(path.join(root,file),'utf8')}))];
}

/** The commit where the work of this checkout left develop. */
export const startOfWork = root => git(root,'merge-base','HEAD','origin/develop').trim();
