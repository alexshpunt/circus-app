#!/usr/bin/env node
// Tells which chat made a commit, so that you can ask or tell it. The hook commit-msg wrote the chat into the commit.
//   node .githooks/chat.mjs <commit>   prints the address of the chat for `circus send`, or `closed`
import { execFileSync } from 'node:child_process';

/** The trailer has the ID of the session. The repository is public, so the title of the chat stays out. */
export const TRAILER = 'Chat';
// Circus Core puts the ID of the session on the terminal of its agent.
const LABEL = 'circus';
const PATIENCE = 5000;

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const hc = (...args) => JSON.parse(execFileSync('circus', [...args, '--json'],
  { encoding: 'utf8', timeout: PATIENCE, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, HC_NO_AUTOSTART: '1' } }));

/** The session of the chat that a terminal belongs to: a command can have a terminal of its own below the one of its agent. */
export function sessionOf(terminal) {
  for (let next = terminal; next;) {
    const { labels, parent } = hc('get', next);
    if (labels?.[LABEL]) return labels[LABEL];
    next = parent;
  }
}

/** The session in the trailer of a commit. GitHub makes the merge of a pull request, so there the last merged commit counts. */
function sessionIn(commit) {
  const read = name => git('log', '-1', `--format=%(trailers:key=${TRAILER},valueonly)`, name).split('\n').at(-1);
  const [, merged] = git('log', '-1', '--format=%P', commit).split(' ');
  return read(commit) || merged && read(merged);
}

/** The address of the terminal of a chat, or `closed`. */
export const addressOf = session => hc('ls', '--label', `${LABEL}=${session}`).terminals[0]?.address ?? 'closed';

/**
 * The chat that made a commit.
 * @returns {string|undefined} The address of its terminal, `closed`, or nothing if the commit names no chat.
 */
export function chatOf(commit) {
  const session = sessionIn(git('rev-parse', '--verify', commit + '^{commit}'));
  return session && addressOf(session);
}

if (import.meta.main) {
  const [commit] = process.argv.slice(2);
  if (!commit) {
    console.error('Usage: node .githooks/chat.mjs <commit>');
    process.exit(2);
  }
  const chat = chatOf(commit);
  if (!chat) {
    console.error(`${commit} names no chat: a person made it, or it is older than this rule.`);
    process.exit(1);
  }
  console.log(chat);
}
