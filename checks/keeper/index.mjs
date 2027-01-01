#!/usr/bin/env node
// Keeps develop repaired and main green, see "The keeper of develop" in docs/development.md.
//   node checks/keeper/index.mjs <folder>              looks once at the runs of CI and does what they ask for
//   node checks/keeper/index.mjs <folder> on|off|try   turns it on or off. try: it only prints what it would do
// The folder has config.json, and gets state.json and, for the mode try, tried.json:
//   mode     on, off or try
//   run      the program that runs a check: it gets a commit and a script for the shell. At SIGTERM it ends its job
//   pause    the seconds between two readings of the runs during a search, if not 120
//   folder   the checkout where a new agent starts
//   agent    the options of `circus agents start` that choose the new agent
//   manager  the chat that hears when the keeper itself needs help
import {execFileSync} from 'node:child_process';
import {existsSync,readFileSync,renameSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileOf,headlineOf,runAlone} from './alone.mjs';
import {readChecks,readRuns} from './runs.mjs';
import {checksIn,findCause,git,isInside,parentsOf} from './search.mjs';
import {brokenText,failingText,hasPlace,openChatOf,send,startAgent,unstableText,waitingText} from './tell.mjs';

const CHECKS = 'ci.yml',WINDOWS = 'windows.yml',MODES = ['on','off','try'];
// A pass in the search can be the luck of an unstable check, so it counts only after this number of tries.
const TRIES = 3;
// The commit that gets the blame must fail each time, and the newest develop must pass each time to count as repaired.
const PROOFS = 2;
// After this number of red runs in a row somebody hears about an unstable check, and after as many green ones it is forgotten.
const ROW = 3;
// One failed look can be a short fault of the network.
const FAILED_LOOKS = 3;

const [folderName = '',wanted] = process.argv.slice(2),folder = path.resolve(folderName);
const configFile = path.join(folder,'config.json');
const readJson = file => JSON.parse(readFileSync(file,'utf8'));
function writeJson(file,value) {
  writeFileSync(file + '.new',JSON.stringify(value,null,2) + '\n');
  renameSync(file + '.new',file);
}
const config = readJson(configFile);
if (wanted) {
  if (!MODES.includes(wanted)) throw new Error(`Use one of ${MODES.join(', ')}, not ${wanted}`);
  writeJson(configFile,{...config,mode:wanted});
  console.log(`The keeper is now: ${wanted}`);
  process.exit();
}
if (config.mode === 'off') process.exit();
process.chdir(new URL('../../',import.meta.url).pathname);

const PAUSE = (config.pause ?? 120) * 1000;
const isOn = config.mode === 'on';
// What the keeper only printed was told to nobody. And a try must not lose what was told, or the count of the agents.
const stateFile = path.join(folder,isOn ? 'state.json' : 'tried.json');
// faults: check, error, url, and the commit if it is proven. firstError is there if the check failed in another way on the commit.
// unstable: check -> the IDs of its red runs. After a row of them also the urls, and the commit that changed the check last.
// Both have told, the address that got the message, and waits, if no agent could start for it.
// results: of the search that is not at its end, so a restart goes on with it. agents: address and time of each start.
const EMPTY = {faults:[],unstable:{},results:{},examined:{},agents:[],failedLooks:0};
const state = existsSync(stateFile) ? readJson(stateFile) : EMPTY;
const save = () => writeJson(stateFile,state);
const say = text => console.log(text);
const keyOf = run => `${run.id}/${run.attempt}`;
const short = commit => commit.slice(0,9);

/** A look can take an hour, and somebody can turn the keeper off meanwhile. The end of the process also ends the check that runs. */
function stopIfChanged() {
  if (readJson(configFile).mode === config.mode) return;
  say('Somebody turned the keeper to another mode, so this look ends');
  process.exit();
}

/** Ends a search: a newer run of CI shows that the check passes again. */
class PassesAgain extends Error {}

const passesIn = (run,check) => checksOf(run).ok.includes(check) || !checksIn(run.commit).includes(check);

/** CI goes on during a search. So main moves meanwhile, and this tells if a run after the red one shows that the check passes again. */
function isOver({check,url}) {
  try {
    const runs = readRuns(CHECKS);
    moveMain(runs);
    return runs.slice(0,runs.findIndex(run => run.url === url) + 1).some(run => run.isDecided && passesIn(run,check));
  } catch (error) {
    // A short fault of the network must not end a long search. If it stays, the next look counts it.
    console.error(error.message);
    return false;
  }
}

/** @param {{check: string, url: string}} fault The check and its red run. */
async function resultOf(fault,commit,tries,expected = 'pass') {
  const {check} = fault,key = `${commit} ${check} ${tries} ${expected}`;
  if (!state.results[key]) {
    stopIfChanged();
    if (isOver(fault)) throw new PassesAgain();
    const search = new AbortController();
    const timer = setInterval(() => {
      stopIfChanged();
      if (isOver(fault)) search.abort();
    },PAUSE);
    const result = await runAlone(config.run,commit,check,tries,expected,search.signal).finally(() => clearInterval(timer));
    if (!result) throw new PassesAgain();
    state.results[key] = result;
    say(`${check} alone on ${short(commit)}: ${result.passed ? 'passes' : 'fails'}`);
    save();
  }
  return state.results[key];
}

const read = new Map();
function checksOf(run) {
  const key = keyOf(run);
  if (!read.has(key)) read.set(key,readChecks(run,checksIn(run.commit)));
  return read.get(key);
}

/** The last runs that came to a result, this one first. Nothing if there are too few for a row. */
function rowFrom(run,runs) {
  const row = runs.slice(runs.indexOf(run)).filter(({isDecided}) => isDecided).slice(0,ROW);
  return row.length === ROW ? row : [];
}
const isWholeRow = (row,test) => row.length > 0 && row.every(test);
const isRed = (run,check) => check === WINDOWS ? !run.passed : checksOf(run).failed.includes(check);
const isGreen = (run,check) => check === WINDOWS ? run.passed : checksOf(run).ok.includes(check);

/** The files that make this check. The Windows check has its list in its workflow. */
function filesOf(check) {
  if (check !== WINDOWS) return [fileOf(check)];
  return readFileSync('.github/workflows/' + WINDOWS,'utf8').match(/paths: &paths\n((?: +[-#].*\n)+)/)[1]
    .split('\n').map(line => line.match(/^ +- (.+)$/)?.[1]).filter(Boolean).map(glob => `:(glob)${glob}`);
}

function countUnstable(check,run,runs) {
  const entry = state.unstable[check] ??= {runs:[]};
  if (!entry.runs.includes(run.id)) entry.runs.push(run.id);
  say(`${check} is unstable: ${entry.runs.length} times until now`);
  const row = rowFrom(run,runs);
  if (entry.commit || !isWholeRow(row,one => isRed(one,check))) return;
  entry.commit = git('log','-1','--format=%H',run.commit,'--',...filesOf(check));
  entry.urls = row.map(({url}) => url);
}

/**
 * A message that nobody got yet is out of date after one green run. After a sent one, the check must show that it is steady.
 * @param {string[]} checks Those of this workflow: its runs tell nothing about the others.
 */
function forgetSteady(checks,run,runs) {
  for (const check of checks) {
    const entry = state.unstable[check];
    if (entry?.commit && isGreen(run,check) && (!entry.told || isWholeRow(rowFrom(run,runs),one => isGreen(one,check)))) state.unstable[check] = {runs:entry.runs};
  }
}

function close(isRepaired) {
  for (const fault of state.faults.filter(isRepaired)) say(`${fault.check} is repaired`);
  state.faults = state.faults.filter(fault => !isRepaired(fault));
}

/** The pushes from the last one where the check passed, or did not exist yet, to this run. The oldest first. */
function pushesSince(check,run,runs) {
  const older = runs.slice(runs.indexOf(run) + 1);
  const last = older.findIndex(one => !checksIn(one.commit).includes(check) || one.isDecided && isGreen(one,check));
  return last < 0 ? [] : [run,...older.slice(0,last + 1)].map(({commit}) => commit).reverse();
}

/** The commit that broke the check, if the check fails on it each time and passes each time on the commit before it. */
async function findProven(check,run,runs) {
  const fault = {check,url:run.url},pushes = pushesSince(check,run,runs);
  const passes = async commit => (await resultOf(fault,commit,TRIES)).passed;
  const commit = pushes.length ? await findCause(pushes,async one => one !== run.commit && await passes(one)) : undefined;
  if (!commit || (await resultOf(fault,commit,PROOFS,'fail')).passed) return;
  // A merge can bring an old fault to develop, and then only its side of develop passes.
  for (const parent of parentsOf(commit)) if (await passes(parent)) return commit;
}

/** The fault behind a red check, or nothing if the check passes alone. */
async function findFault(check,run,runs) {
  const {passed,error} = await resultOf({check,url:run.url},run.commit,1);
  if (passed) return;
  const commit = await findProven(check,run,runs);
  say(commit ? `${check} fails since ${short(commit)}` : `${check} fails, but no commit is proven to be the cause`);
  // An earlier error can hide the one of the red run, so the message needs both when they differ.
  const first = commit && state.results[`${commit} ${check} ${PROOFS} fail`].error;
  const fault = {check,error,firstError:first && headlineOf(first) !== headlineOf(error) ? first : undefined,url:run.url,commit};
  state.faults.push(fault);
  save();
  return fault;
}

async function examine(run,runs) {
  const {failed,unnamed} = checksOf(run);
  close(({check}) => passesIn(run,check));
  forgetSteady(checksIn(run.commit),run,runs);
  for (const job of unnamed) say(`The job ${job} failed outside of the checks`);
  for (const check of failed) {
    try {
      const fault = state.faults.find(one => one.check === check) ?? await findFault(check,run,runs);
      if (!fault?.commit) countUnstable(check,run,runs);
    } catch (error) {
      if (!(error instanceof PassesAgain)) throw error;
      say(`${check} passes in a newer run, so its search ends`);
    }
  }
  state.results = {};
}

/** This check needs Windows, so nothing can prove which commit broke it. A rerun on GitHub can need the approval of a person. */
function examineWindows(run,runs) {
  forgetSteady([WINDOWS],run,runs);
  if (!run.passed) countUnstable(WINDOWS,run,runs);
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
function moveMain(runs = readRuns(CHECKS)) {
  const windows = readRuns(WINDOWS);
  const isGood = ({commit,passed}) => passed && (windows.find(run => isInside(run.commit,commit))?.passed ?? true);
  git('fetch','--quiet','origin');
  const best = runs.find(isGood),main = git('rev-parse',isOn || !state.main ? 'refs/remotes/origin/main' : state.main);
  if (!best || isInside(best.commit,main)) return;
  stopIfChanged();
  if (isOn) execFileSync('git',['push','--quiet','origin',`${best.commit}:refs/heads/main`],{stdio:'inherit',env:{...process.env,CIRCUS_MOVE_MAIN:'1'}});
  state.main = best.commit;
  save();
  say(`main ${isOn ? 'moves' : 'would move'} from ${short(main)} to ${short(best.commit)}`);
}

/** What nobody heard yet. One fault can fail several checks, and all of them go into one message. */
function messagesToSend() {
  const byCommit = Object.groupBy(state.faults.filter(({commit}) => commit),({commit}) => commit);
  const broken = Object.entries(byCommit).filter(([,faults]) => !faults.some(({told}) => told))
    .map(([commit,items]) => ({commit,items,isProven:true,textOf:left => brokenText(commit,left)}));
  const unstable = Object.entries(state.unstable).filter(([,{commit,told}]) => commit && !told)
    .map(([check,entry]) => ({commit:entry.commit,items:[entry],textOf:() => unstableText(check,entry,check === WINDOWS)}));
  return [...broken,...unstable];
}

/** The search took its time, so somebody can have repaired the fault already. */
async function closeRepaired(faults) {
  git('fetch','--quiet','origin');
  const newest = git('rev-parse','refs/remotes/origin/develop'),repaired = new Set();
  for (const fault of faults) {
    try {
      if ((await resultOf(fault,newest,PROOFS)).passed) repaired.add(fault);
    } catch (error) {
      if (!(error instanceof PassesAgain)) throw error;
      repaired.add(fault);
    }
  }
  close(fault => repaired.has(fault));
  return faults.filter(fault => !repaired.has(fault));
}

async function tell({commit,items,isProven,textOf}) {
  const chat = isOn ? openChatOf(commit) : undefined;
  const mustWait = isOn && !chat && !hasPlace(state);
  if (mustWait && items.some(({waits}) => waits)) return;
  const left = isProven ? await closeRepaired(items) : items;
  save();
  if (!left.length) return;
  stopIfChanged();
  const text = textOf(left);
  if (mustWait) {
    send(config.manager,waitingText(text));
    for (const item of left) item.waits = true;
    save();
    return;
  }
  let reader = chat ?? 'nobody, because the keeper only tries,';
  if (chat) send(chat,text);
  else if (isOn) {
    // It counts before the start: a start that gives an error can have made an agent, and the next look tries again.
    const agent = {startedAt:Date.now()};
    state.agents.push(agent);
    save();
    reader = agent.address = startAgent(config,text);
  }
  for (const item of left) item.told = reader;
  save();
  say(`${reader} got this message:\n${text}`);
}

// A step that fails, such as one without a network or a message to a chat that waits for its user, does not stop the others.
// The next look tries it again.
const errors = [];
async function attempt(step) {
  try {
    await step();
  } catch (error) {
    errors.push(error.stderr ? `${error.message}\n${error.stderr}` : error.message);
    console.error(errors.at(-1));
    process.exitCode = 1;
  }
}
await attempt(() => moveMain());
await attempt(() => examineNewest(WINDOWS,examineWindows));
await attempt(() => examineNewest(CHECKS,examine));
for (const message of messagesToSend()) await attempt(() => tell(message));
state.failedLooks = errors.length ? state.failedLooks + 1 : 0;
if (!errors.length) state.hasComplained = false;
save();
if (isOn && state.failedLooks >= FAILED_LOOKS && !state.hasComplained) {
  send(config.manager,failingText(state.failedLooks,errors));
  state.hasComplained = true;
  save();
}
