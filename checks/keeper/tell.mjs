// Tells the chat of a commit that the commit broke a check. If the chat is closed, a new agent gets the work.
import {execFileSync} from 'node:child_process';
import {chatOf} from '../../.githooks/chat.mjs';
import {git,parentsOf} from './search.mjs';

const SENDER = 'Checks of develop';
const hc = (...args) => execFileSync('hc',args,{encoding:'utf8',stdio:['ignore','pipe','pipe']});
const nameOf = commit => git('log','-1','--format=%h "%s"',commit);

/** How sure it is that this commit is the cause, in the words of the message. */
function reasonFor({commit,candidates}) {
  if (candidates?.length > 1) return `The check ran only one time, so it can be unstable. The search cannot run this check on single commits. Yours is the last of ${candidates.length} commits that changed its files since it passed:\n${candidates.map(one => '- ' + nameOf(one)).join('\n')}`;
  if (candidates) return 'The check ran only one time, so it can be unstable. Yours is the only commit that changed the files of this check since it passed.';
  if (parentsOf(commit).length > 1) return 'It is a merge: the check passes on each side alone and fails with both together. So look for two changes that do not fit, or for a new check that found a fault of the other side.';
  return 'The check passes on the commit before it and fails on this one. If this commit added or changed the check, the check itself can be wrong.';
}

export function messageFor(commit,faults) {
  const errors = faults.map(({check,error,firstError,url}) => `${check}, ${url}\n${error ?? 'The error is in the log of this run.'}`
    + (firstError ? `\n\nOn commit ${nameOf(commit)} itself, ${check} failed in another way. So that error hid the one above, or a later commit brought the one above:\n${firstError}` : ''));
  return `Commit ${nameOf(commit)} broke ${faults.length > 1 ? 'these checks' : 'a check'} on develop: ${faults.map(({check}) => check).join(', ')}.
${reasonFor(faults[0])}
Repair it with the next commit on develop. Revert the commit first only if it stops the work of the user. If develop has the repair already, there is nothing to do. You get no second message about this fault.

${errors.join('\n\n')}`;
}

/**
 * @param {string} folder The checkout where a new agent starts.
 * @returns {string} Who got the message.
 */
export function tell(commit,faults,folder) {
  const message = messageFor(commit,faults),chat = chatOf(commit);
  if (chat && chat !== 'closed') {
    hc('send','--from',SENDER,chat,message);
    return chat;
  }
  hc('agents','start','--cwd',folder,`The chat that made this commit of Circus is closed, so the repair is your work. Work in a worktree of your own.\n\n${message}`);
  return 'a new agent';
}
