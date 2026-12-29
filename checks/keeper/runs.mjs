// What the runs of CI on develop tell: which checks passed and which failed.
import {execFileSync} from 'node:child_process';
import {BUILD,BUILD_CHECK,isUnit} from './alone.mjs';

const gh = (...args) => execFileSync('gh',args,{encoding:'utf8',maxBuffer:Infinity,stdio:['ignore','pipe','pipe']});
const api = path => gh('api','repos/{owner}/{repo}/actions/'+path);

// Without the first check of each run, not even the preview started.
const FIRST_CHECK = 'live';

/** The last pushes to develop, the newest first, also those whose run did not start or was cancelled. */
export function readRuns(workflow) {
  const {workflow_runs} = JSON.parse(api(`workflows/${workflow}/runs?branch=develop&event=push&per_page=100`));
  return workflow_runs.map(({id,run_attempt,head_sha,status,conclusion,html_url}) => ({
    id,attempt:run_attempt,commit:head_sha,url:html_url,passed:conclusion === 'success',
    isDecided:status === 'completed' && ['success','failure','timed_out'].includes(conclusion),
  }));
}

/** The names of the checks in the log of a job. The runner of the checks and the one of Node print them in different forms. */
export function readLog(log) {
  const lines = log.split('\n').map(line => line.replace(/^\S+Z /,'').trimEnd());
  const named = result => lines.map(line => line.match(/^(ok  |FAIL) ([\w-]+) [\d.]+s$/)).filter(match => match?.[1] === result).map(match => match[2]);
  const files = lines.map(line => line.match(/^test at checks[\\/]([\w-]+\.test\.mjs):/)?.[1]).filter(Boolean);
  return {ok:named('ok  '),failed:[...new Set([...named('FAIL'),...files])]};
}

/**
 * The checks of a run of ci.yml: {ok, failed, unnamed}. `unnamed` has the jobs that failed outside of the checks, such as
 * in the installation of the browser. A check that is in no list gave no result that counts.
 * @param {string[]} all The checks that this commit has.
 */
export function readChecks(run,all) {
  if (run.passed) return {ok:all,failed:[],unnamed:[]};
  const ok = [],failed = [],unnamed = [];
  const {jobs} = JSON.parse(api(`runs/${run.id}/jobs?per_page=100`));
  for (const job of jobs) {
    const ends = text => job.steps.find(({name}) => name.includes(text))?.conclusion;
    const log = readLog(api(`jobs/${job.id}/logs`)),names = [...log.failed];
    if (job.name === 'unit') {
      if (ends('--check') === 'success') ok.push(BUILD_CHECK);
      if (ends('--check') === 'failure') names.push(BUILD_CHECK);
      if (ends('--test') === 'success' || names.length && ends('--test') === 'failure')
        ok.push(...all.filter(file => file.endsWith('.test.mjs') && !names.includes(file)));
    } else {
      ok.push(...log.ok);
      if (!names.length && ends('part of the checks') === 'failure') names.push(FIRST_CHECK);
    }
    if (!names.length && job.conclusion !== 'success') unnamed.push(job.name);
    failed.push(...names);
  }
  // Each part of the checks builds the page and runs the first check, so these can have both results. If one of them passed
  // in no part, the page does not start, and the failures of the other browser checks tell nothing.
  const isPageBroken = [BUILD,FIRST_CHECK].some(name => failed.includes(name) && !ok.includes(name));
  const isCause = name => !isPageBroken || isUnit(name) || [BUILD,BUILD_CHECK,FIRST_CHECK].includes(name);
  return {ok:ok.filter(name => !failed.includes(name)),failed:[...new Set(failed)].filter(isCause),unnamed};
}
