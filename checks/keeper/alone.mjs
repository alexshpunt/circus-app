// Runs one check alone on one commit, on the machine for the checks.
import {spawn} from 'node:child_process';
import {once} from 'node:events';

/** The build that each run of the browser checks starts with, and "node src/build.mjs --check". All other checks have the name of their file. */
export const BUILD = 'build',BUILD_CHECK = 'build --check';

const RESULT = /^keeper: (pass|fail)$/m;
const LINES_OF_ERROR = 25;

/**
 * The script for the shell. It runs in a checkout of the commit, and its last line is the result. So a job that did not
 * come to its end has no result. The versions of all commits must understand it, so it uses only the oldest commands.
 */
export function scriptFor(check,times) {
  const isTest = check.endsWith('.test.mjs');
  const command = check === BUILD_CHECK ? 'node src/build.mjs --check' : isTest ? `node --test checks/${check}` : `node checks/run.mjs ${check === BUILD ? '' : check}`;
  // The runner also runs other checks, so only the line of this one counts.
  const passed = isTest || check === BUILD_CHECK ? '[ $status = 0 ]' : `grep -q '^ok   ${check} ' "$log"`;
  const file = [BUILD,BUILD_CHECK].includes(check) ? 'src/build.mjs' : isTest ? `checks/${check}` : `checks/${check}.cjs`;
  return `log=$(mktemp)
if [ -e ${file} ]; then
  for try in $(seq ${times}); do
    status=0; ${command} >"$log" 2>&1 || status=$?
    if ! ${passed}; then cat "$log"; rm "$log"; echo 'keeper: fail'; exit 0; fi
  done
fi
rm "$log"; echo 'keeper: pass'`;
}

/** The lines that tell why the check failed, without those of the other checks of the same run. */
export function errorIn(output,check) {
  const lines = output.slice(0,output.search(RESULT)).trimEnd().split('\n');
  const end = lines.findIndex(line => line.startsWith(`FAIL ${check} `));
  const own = end < 0 ? lines : lines.slice(lines.slice(0,end).findLastIndex(line => /^(ok  |FAIL) /.test(line)) + 1,end);
  // A browser check starts with its error. Node has a summary with the error at the end.
  return (end < 0 ? own.slice(-LINES_OF_ERROR) : own.slice(0,LINES_OF_ERROR)).join('\n');
}

/** The line that names the error, without its numbers: line numbers and times change from commit to commit. */
export const headlineOf = error => (error.split('\n').find(line => /error/i.test(line)) ?? error).replace(/\d+/g,'');

/**
 * @param {string[]} program Gets the commit and the script, and runs the script in a checkout of this commit.
 * @returns {Promise<{passed: boolean, error?: string}>} A check that the commit does not have cannot fail there, so it passes.
 */
export async function runAlone(program,commit,check,times) {
  const [file,...args] = program,output = [];
  const child = spawn(file,[...args,commit,scriptFor(check,times)],{stdio:['ignore','pipe','pipe']});
  for (const stream of [child.stdout,child.stderr]) stream.on('data',chunk => output.push(chunk));
  const [status] = await once(child,'close'),text = Buffer.concat(output).toString(),result = text.match(RESULT)?.[1];
  if (!result) throw new Error(`${check} did not run on ${commit}, exit ${status}: ${text.trim().slice(-500)}`);
  return result === 'pass' ? {passed:true} : {passed:false,error:errorIn(text,check)};
}
