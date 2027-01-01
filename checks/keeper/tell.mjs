// The messages of the keeper, and who gets them. If the chat of a commit is closed, a new agent gets the work.
import {execFileSync} from 'node:child_process';
import {chatOf} from '../../.githooks/chat.mjs';
import {git,parentsOf} from './search.mjs';

const SENDER = 'Checks of develop';
// A new agent costs money.
const AGENTS_IN_A_DAY = 3,DAY = 24 * 60 * 60 * 1000;
// The system takes at most 128 KB in one argument of a command, and a character can have several bytes. The names come first.
const LONGEST = 30000;
const cut = text => text.length > LONGEST ? text.slice(0,LONGEST) + '\n\nThe rest is cut, because the message is too long. The logs of the runs have it.' : text;
const hc = (...args) => execFileSync('circus',args,{encoding:'utf8',stdio:['ignore','pipe','pipe']});
const nameOf = commit => git('log','-1','--format=%h "%s"',commit);

export function brokenText(commit,faults) {
  const reason = parentsOf(commit).length > 1
    ? 'It is a merge: the check passes on develop before it and fails with both sides together. So look for two changes that do not fit, for a new check that found a fault of the other side, or for an old fault that the branch brought back.'
    : 'Alone, the check passes each time on the commit before it and fails each time on this one. If this commit added or changed the check, the check itself can be wrong.';
  const errors = faults.map(({check,error,firstError,url}) => `${check}, ${url}\n${error}`
    + (firstError ? `\n\nOn commit ${nameOf(commit)} itself, ${check} failed in another way. So that error hid the one above, or a later commit brought the one above:\n${firstError}` : ''));
  return `Commit ${nameOf(commit)} broke ${faults.length > 1 ? 'these checks' : 'a check'} on develop: ${faults.map(({check}) => check).join(', ')}.
${reason}
Repair it with the next commit on develop. Revert the commit first only if it stops the work of the user. If develop has the repair already, there is nothing to do. You get no second message about this fault.

${errors.join('\n\n')}`;
}

export function unstableText(check,{commit,urls},isWindows) {
  return `The check ${check} is unstable: it failed in the last ${urls.length} runs of CI on develop, but ${isWindows ? 'it cannot run alone here, so no commit is proven to be the cause' : 'its results alone do not prove that a commit is the cause'}.
Your commit ${nameOf(commit)} is not blamed. You get this message because it is the last one that changed the files of this check, so you know them best.
main does not move while the check is red. Find out why it fails in CI, and repair the check or the app on develop. If develop has the repair already, there is nothing to do. You get no second message until the check was green in ${urls.length} runs in a row.

${urls.join('\n')}`;
}

export const waitingText = text => `The keeper of develop starts no new agent for the message below: one of its agents still works, or ${AGENTS_IN_A_DAY} started in the last 24 hours. The fault stays in its list, and an agent starts when there is a place. You hear this once for each message.\n\n${text}`;

export const failingText = (looks,errors) => `The keeper of develop failed in ${looks} looks in a row. It tries again after each pause, and you hear nothing more until it worked and failed again.\n\n${errors.join('\n\n')}`;

/** @returns {string|undefined} Nothing if the chat of the commit is closed, or if the commit names none. */
export function openChatOf(commit) {
  const chat = chatOf(commit);
  return chat === 'closed' ? undefined : chat;
}

export const send = (address,text) => hc('send','--from',SENDER,address,cut(text));

/** One agent works at a time. It has its place until its fault is repaired or its check is steady, also while it waits for CI. */
export function hasPlace({agents,faults,unstable}) {
  if (agents.filter(({startedAt}) => Date.now() - startedAt < DAY).length >= AGENTS_IN_A_DAY) return false;
  const {terminals} = JSON.parse(hc('ls','--json'));
  const open = [...faults,...Object.values(unstable)];
  return !agents.some(({address}) => {
    const terminal = terminals.find(one => one.address === address);
    return terminal && (['working','blocked'].includes(terminal.status) || open.some(({told}) => told === address));
  });
}

/** @returns {string} The address of the new agent. */
export function startAgent({folder,agent},text) {
  const task = `The chat that made the commit below in Circus is closed, so the work is yours. Work in a worktree of your own.\n\n${text}`;
  return JSON.parse(hc('agents','start','--json',...agent,'--cwd',folder,cut(task))).terminal;
}
