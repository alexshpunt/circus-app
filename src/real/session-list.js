// The sessions that an agent has on disk, by their names. Circus never reads what is in them.
const {readTitle} = require('real/agent-message');

function ageOf(time) {
  const minutes = Math.floor((Date.now()-Date.parse(time))/60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return minutes+' min ago';
  if (minutes < 24*60) return Math.floor(minutes/60)+' h ago';
  return new Date(time).toLocaleDateString('en',{day:'numeric',month:'short'});
}
/** Resolves with [{sessionId, title, updatedAt}] of one folder. link: the machine, see link.js. */
async function listSessions(link, agent, folder) {
  const sessions = [];
  let cursor;
  do {
    const page = await link.request(agent,'session/list',{cwd:folder,...(cursor && {cursor})});
    sessions.push(...page.sessions.map(session => ({...session,title:readTitle(session.title)})));
    cursor = page.nextCursor;
  } while (cursor);
  return sessions;
}
module.exports = {ageOf,listSessions};
