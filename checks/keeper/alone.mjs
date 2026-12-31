// Runs one check alone on one commit, on the machine for the checks.
import {spawn} from 'node:child_process';
import {once} from 'node:events';

/** The build that each run of the browser checks starts with, and "node src/build.mjs --check". All other checks have the name of their file. */
export const BUILD = 'build',BUILD_CHECK = 'build --check';

const RESULT = /^keeper: (pass|fail)$/m;
const LINES_OF_ERROR = 25;
// A line can hold a whole page, and a message that is too long for a command would never go out.
const LENGTH_OF_LINE = 500;
// The queue of the machine can be long, but a machine that went away must not stop the keeper for good.
const PATIENCE = 2 * 60 * 60 * 1000;

export const isUnit = check => check.endsWith('.test.mjs');
export const fileOf = check => [BUILD,BUILD_CHECK].includes(check) ? 'src/build.mjs' : `checks/${check}${isUnit(check) ? '' : '.cjs'}`;

/**
 * The script for the shell. It runs in a checkout of the commit, and its last line is the result. So a job that did not
 * come to its end has no result. The versions of all commits must understand it, so it uses only the oldest commands.
 * It ends after the first try that is not as expected.
 */
export function scriptFor(check,times,expected) {
  const command = check === BUILD_CHECK ? 'node src/build.mjs --check' : isUnit(check) ? `node --test ${fileOf(check)}` : `node checks/run.mjs ${check === BUILD ? '' : check}`;
  // The runner also runs other checks, so only the line of this one counts.
  const passed = isUnit(check) || check === BUILD_CHECK ? '[ $status = 0 ]' : `grep -q '^ok   ${check} ' "$log"`;
  return `log=$(mktemp) result=pass
if [ -e ${fileOf(check)} ]; then
  for try in $(seq ${times}); do
    status=0; ${command} >"$log" 2>&1 || status=$?
    if ${passed}; then result=pass; else result=fail; fi
    if [ $result != ${expected} ]; then break; fi
  done
fi
if [ $result = fail ]; then cat "$log"; fi
rm "$log"; echo "keeper: $result"`;
}

/** The lines that tell why the check failed, without those of the other checks of the same run. */
export function errorIn(output,check) {
  const lines = output.slice(0,output.search(RESULT)).trimEnd().split('\n');
  const end = lines.findIndex(line => line.startsWith(`FAIL ${check} `));
  const own = end < 0 ? lines : lines.slice(lines.slice(0,end).findLastIndex(line => /^(ok  |FAIL) /.test(line)) + 1,end);
  // A browser check starts with its error. Node has a summary with the error at the end.
  return (end < 0 ? own.slice(-LINES_OF_ERROR) : own.slice(0,LINES_OF_ERROR)).map(line => line.slice(0,LENGTH_OF_LINE)).join('\n');
}

/** The line that names the error, without its numbers: line numbers and times change from commit to commit. */
export const headlineOf = error => (error.split('\n').find(line => /error/i.test(line)) ?? error).replace(/\d+/g,'');

/**
 * @param {string[]} program Gets the commit and the script, and runs the script in a checkout of this commit.
 * @param {'pass'|'fail'} expected The result that all tries must have. Another one ends the tries and is the result.
 * @param {AbortSignal} signal Stops the program when nobody needs the result any more. The program must then end its job on the machine.
 * @returns {Promise<{passed: boolean, error?: string}|undefined>} Nothing after a stop. A check that the commit does not have cannot fail there, so it passes.
 */
export async function runAlone(program,commit,check,times,expected,signal) {
  const [file,...args] = program,output = [];
  const child = spawn(file,[...args,commit,scriptFor(check,times,expected)],{stdio:['ignore','pipe','pipe'],timeout:PATIENCE});
  for (const stream of [child.stdout,child.stderr]) stream.on('data',chunk => output.push(chunk));
  const stop = () => child.kill();
  signal.addEventListener('abort',stop);
  process.on('exit',stop);
  const [status,killedBy] = await once(child,'close').finally(() => process.off('exit',stop));
  if (signal.aborted) return;
  const text = Buffer.concat(output).toString(),result = text.match(RESULT)?.[1];
  if (!result) throw new Error(`${check} did not run on ${commit}, ${killedBy ?? 'exit ' + status}: ${text.trim().slice(-500)}`);
  return result === 'pass' ? {passed:true} : {passed:false,error:errorIn(text,check)};
}
