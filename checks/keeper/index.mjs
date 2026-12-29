#!/usr/bin/env node
// Keeps develop repaired and main green, see "The keeper of develop" in docs/development.md.
//   node checks/keeper/index.mjs <folder>   looks once at the runs of CI and does what they ask for
// The folder has config.json and gets state.json:
//   run      the program that runs a check: it gets a commit and a script for the shell
//   folder   the checkout where a new agent starts
//   isOn     without it, the keeper only prints what it would send and where it would move main
import {execFileSync} from 'node:child_process';
import {existsSync,readFileSync,renameSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {headlineOf,runAlone} from './alone.mjs';
import {readChecks,readRuns} from './runs.mjs';
import {checksIn,findCause,git,isInside} from './search.mjs';
import {messageFor,tell} from './tell.mjs';

const CHECKS = 'ci.yml',WINDOWS = 'windows.yml';
// A pass in the search can be the luck of an unstable check, so it counts only after this number of tries.
const TRIES = 3;

const folder = path.resolve(process.argv[2] ?? '');
const config = JSON.parse(readFileSync(path.join(folder,'config.json'),'utf8'));
process.chdir(new URL('../../',import.meta.url).pathname);

const stateFile = path.join(folder,'state.json');
// faults: open ones, {check, error, firstError, url, commit, told}. firstError is there if the check failed in another way on the commit. unstable: check -> the runs where it failed only once.
// results: of the search that is not at its end, so a restart goes on with it.
const state = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile,'utf8')) : {faults:[],unstable:{},results:{},examined:{}};
function save() {
  writeFileSync(stateFile + '.new',JSON.stringify(state,null,2));
  renameSync(stateFile + '.new',stateFile);
}
const say = text => console.log(text);
const keyOf = run => `${run.id}/${run.attempt}`;
const short = commit => commit.slice(0,9);

async function resultOf(commit,check,tries) {
  const key = `${commit} ${check} ${tries}`;
  if (!state.results[key]) {
    state.results[key] = await runAlone(config.run,commit,check,tries);
    say(`${check} alone on ${short(commit)}: ${state.results[key].passed ? 'passes' : 'fails'}`);
    save();
  }
  return state.results[key];
}

function close(isRepaired) {
  for (const fault of state.faults.filter(isRepaired)) say(`${fault.check} is repaired`);
  state.faults = state.faults.filter(fault => !isRepaired(fault));
}

function countUnstable(check,run) {
  const runs = state.unstable[check] ??= [];
  if (!runs.includes(run.id)) runs.push(run.id);
  say(`${check} is unstable: ${runs.length} times until now`);
}

/** The pushes from the last one where the check passed, or did not exist yet, to this run. The oldest first. */
function pushesSince(check,run,runs) {
  const older = runs.slice(runs.indexOf(run) + 1);
  const last = older.findIndex(one => {
    const all = checksIn(one.commit);
    return !all.includes(check) || one.isDecided && readChecks(one,all).ok.includes(check);
  });
  return last < 0 ? [] : [run,...older.slice(0,last + 1)].map(({commit}) => commit).reverse();
}

async function examine(run,runs) {
  const all = checksIn(run.commit),{ok,failed,unnamed} = readChecks(run,all);
  close(({check}) => ok.includes(check) || check !== WINDOWS && !all.includes(check));
  for (const job of unnamed) countUnstable(`job ${job}`,run);
  for (const check of failed) {
    if (state.faults.some(fault => fault.check === check)) continue;
    const {passed,error} = await resultOf(run.commit,check,1);
    if (passed) {
      countUnstable(check,run);
      continue;
    }
    const pushes = pushesSince(check,run,runs);
    const commit = pushes.length ? await findCause(pushes,async one => one === run.commit ? false : (await resultOf(one,check,TRIES)).passed) : undefined;
    say(commit ? `${check} fails since ${short(commit)}` : `${check} fails, but no commit is the cause: it fails also where CI passed it, or it passed in none of the last runs`);
    // An earlier error can hide the one of the red run, so the message needs both when they differ.
    const first = state.results[`${commit} ${check} ${TRIES}`]?.error;
    state.faults.push({check,error,firstError:first && headlineOf(first) !== headlineOf(error) ? first : undefined,url:run.url,commit});
    save();
  }
  state.results = {};
}

/** This check needs Windows, so it does not run alone on older commits. It is not repeated: a rerun on GitHub can need the approval of a person. The files that start it tell who changed them. */
function examineWindows(run,runs) {
  if (run.passed) return close(({check}) => check === WINDOWS);
  if (state.faults.some(({check}) => check === WINDOWS)) return;
  const good = runs.slice(runs.indexOf(run)).find(({passed}) => passed);
  const paths = readFileSync('.github/workflows/' + WINDOWS,'utf8').match(/paths: &paths\n((?: +[-#].*\n)+)/)[1]
    .split('\n').map(line => line.match(/^ +- (.+)$/)?.[1]).filter(Boolean).map(glob => `:(glob)${glob}`);
  const candidates = good ? git('rev-list','--no-merges',run.commit,'--not',good.commit,'--',...paths).split('\n').filter(Boolean) : [];
  state.faults.push({check:WINDOWS,url:run.url,commit:candidates[0],candidates});
}

async function examineNewest(workflow,look) {
  for (;;) {
    const runs = readRuns(workflow),newest = runs.find(({isDecided}) => isDecided);
    if (!newest || state.examined[workflow] === keyOf(newest)) return;
    git('fetch','--quiet','origin');
    say(`${workflow} ${newest.passed ? 'passed' : 'failed'} on ${short(newest.commit)}: ${newest.url}`);
    await look(newest,runs);
    state.examined[workflow] = keyOf(newest);
    save();
  }
}

/** main is the last commit of develop for which all checks passed. The Windows check runs only for some commits, so the last one before counts. */
function moveMain() {
  const windows = readRuns(WINDOWS);
  const isGreen = ({commit,passed}) => passed && (windows.find(run => isInside(run.commit,commit))?.passed ?? true);
  const runs = readRuns(CHECKS);
  git('fetch','--quiet','origin');
  const best = runs.find(isGreen),main = git('rev-parse',config.isOn || !state.main ? 'refs/remotes/origin/main' : state.main);
  if (!best || isInside(best.commit,main)) return;
  if (config.isOn) execFileSync('git',['push','--quiet','origin',`${best.commit}:refs/heads/main`],{stdio:'inherit',env:{...process.env,CIRCUS_MOVE_MAIN:'1'}});
  state.main = best.commit;
  save();
  say(`main ${config.isOn ? 'moves' : 'would move'} from ${short(main)} to ${short(best.commit)}`);
}

/** One fault can fail several checks, and all of them go into one message. */
function tellFaults() {
  const waiting = Object.groupBy(state.faults.filter(({commit,told}) => commit && !told),({commit}) => commit);
  for (const [commit,faults] of Object.entries(waiting)) {
    if (state.faults.some(fault => fault.told && fault.commit === commit)) continue;
    const reader = config.isOn ? tell(commit,faults,config.folder) : 'nobody, because the keeper is off';
    for (const fault of faults) fault.told = reader;
    save();
    say(`${reader} got this message:\n${messageFor(commit,faults)}`);
  }
}

// A step that fails, such as one without a network, does not stop the others. The next look tries it again.
for (const step of [moveMain,() => examineNewest(WINDOWS,examineWindows),() => examineNewest(CHECKS,examine),tellFaults]) {
  try {
    await step();
  } catch (error) {
    console.error(error.stderr ? `${error.message}\n${error.stderr}` : error.message);
    process.exitCode = 1;
  }
}
