// What an agent does and what the user sees of it. The chat keeps the facts in its last turn:
// waits, fault, quiet and working. The sidebar, the chat and the notifications read them here.
const SILENCE = 180,ASKS = 'Asks a question';
const urgency = ['needs','failed','done','frozen','working'];
const faults = {link:'Lost the connection to the model',exit:'The agent exited unexpectedly'};
const minutes = seconds => Math.floor(seconds / 60) + ' min';

function agentOf(turn, {running = !!(turn?.working || turn?.waits),step = turn?.step} = {}) {
  if (turn?.fault) return {state:'failed',fault:faults[turn.fault]};
  if (turn?.waits) return {state:'needs',waits:turn.waits};
  if (running) return {state:'working',step,...(turn?.quiet && {quiet:turn.quiet})};
  return {state:'idle',stopped:turn?.notice === 'Stopped.'};
}
function isSilent({state,quiet}) {
  return state === 'working' && !!quiet && (quiet.kind === 'limit' || quiet.silent >= SILENCE);
}
// Nothing shows for an agent that sleeps, and for a finished reply that the user has seen.
function shown(agent, {awake = true,unread = false} = {}) {
  if (!awake) return '';
  if (agent.state === 'idle') return unread ? 'done' : '';
  return isSilent(agent) ? 'frozen' : agent.state;
}
function mostUrgent(states) {
  return urgency.find(state => states.includes(state)) || '';
}
// Only what the user has to know is in words. The rest is in the motion of the icon.
function word(state, quiet) {
  if (state === 'needs') return 'Needs you';
  if (state === 'failed') return 'Failed';
  if (state !== 'frozen' || !quiet) return '';
  return quiet.kind === 'limit' ? 'Until ' + quiet.until : 'Silent ' + minutes(quiet.silent);
}
// Facts, not guesses: what runs, for how long and since when nothing came.
function doing({step,quiet}) {
  if (quiet?.kind === 'limit') return `Limit until ${quiet.until}. Continues by itself.`;
  if (quiet?.kind === 'model') return 'No response from the model for ' + minutes(quiet.silent);
  if (quiet) return `Running ${quiet.what} · ${minutes(quiet.ran)}`
    + (quiet.silent >= 60 ? `, no output for ${minutes(quiet.silent)}` : '');
  return step || 'Thinking';
}
function fact(agent, {awake = true,unread = false} = {}) {
  if (!awake) return 'Asleep. A message wakes the agent.';
  if (agent.state === 'working') return doing(agent);
  if (agent.state === 'needs') return agent.waits.command ? 'Asks for permission' : ASKS;
  if (agent.state === 'failed') return agent.fault;
  return unread ? 'Finished, not read yet' : '';
}
function news(agent) {
  if (agent.state === 'needs') return agent.waits.command ? 'Asks to run: ' + agent.waits.command : agent.waits.text;
  return agent.fault || '';
}
module.exports = {agentOf,isSilent,shown,mostUrgent,word,doing,fact,news,faults,ASKS};
