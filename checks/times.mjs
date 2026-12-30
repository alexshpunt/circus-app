// Reads from a run of CI how long each browser check took, for the division into parts.
//   node checks/times.mjs         the last green run of develop
//   node checks/times.mjs 123456  this run
// It writes checks/lib/times.json. It needs a login of gh.
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';

const gh = (...args) => execFileSync('gh',args,{encoding:'utf8',maxBuffer:Infinity,stdio:['ignore','pipe','inherit']});
const run = process.argv[2] ?? JSON.parse(gh('run','list','-w','ci.yml','-b','develop','-s','success','-L','1','--json','databaseId'))[0].databaseId;
const {jobs} = JSON.parse(gh('api',`repos/{owner}/{repo}/actions/runs/${run}/jobs?per_page=100`));
const times = {};
for (const {id,name} of jobs.filter(({name}) => /(^|\/ )browser \(/.test(name))) {
  const log = gh('api',`repos/{owner}/{repo}/actions/jobs/${id}/logs`),results = [...log.matchAll(/ (ok  |FAIL) ([\w-]+) ([\d.]+)s\r?$/gm)];
  if (!results.length) throw new Error(`${name} of the run ${run} has no times.`);
  for (const [,result,check,seconds] of results) {
    // A failed check can end early.
    if (result === 'FAIL') throw new Error(`${check} failed in the run ${run}. Name a green one.`);
    // Each part has these.
    if (!['build','live'].includes(check)) times[check] = Math.round(Number(seconds));
  }
}
if (!Object.keys(times).length) throw new Error(`The run ${run} has no browser checks.`);
writeFileSync(new URL('lib/times.json',import.meta.url),JSON.stringify(times,Object.keys(times).sort(),2) + '\n');
console.log(`${Object.keys(times).length} checks of the run ${run}`);
