// What an agent does and what the user sees of it. The chat keeps the facts in its last turn:
// waits, fault, quiet, pauses and working. A failure of the model has its heading in failure and the text of the provider in
// reason, and retries tells that the agent gets the request to go on. The sidebar, the chat and the notifications read them here.
const {lastWords} = require('agents/words');
const SILENCE = 180,ASKS = 'Asks a question';
const urgency = ['needs','failed','done','frozen','working','waiting'];
const faults = {model:'The model did not answer',link:'Lost the connection to the model',exit:'The agent exited unexpectedly'};
const headingOf = turn => turn.failure ?? faults[turn.fault];
const faultOf = turn => turn.reason ?? headingOf(turn);
const failure = ({fault = '',why}) => [fault,why].filter(Boolean).join(': ');
// The user has to log in, so this is no failure of the agent.
const LOGIN = 'Needs a login';
const minutes = seconds => Math.floor(seconds / 60) + ' min';

// wait: what the agent waits for after it stopped, in words. step: what it does now, with the whole command. task: the same in a few words. since: the start of the turn, on the clock of the chat.
function agentOf(turn, {running = !!(turn?.working || turn?.waits),step = turn?.step,task = step,wait} = {}) {
  const words = lastWords(turn);
  // The agent can be at work again before its first new step.
  const goesOn = ['model','login'].includes(turn?.fault) && (running || turn.retries);
  if (turn?.fault === 'login' && !goesOn) return {state:'needs',login:true,...words};
  if (turn?.fault && !goesOn) return {state:'failed',fault:headingOf(turn),...(turn.reason && {why:turn.reason}),...words};
  if (turn?.waits) return {state:'needs',waits:turn.waits,...words};
  if (running || goesOn) return {state:'working',step,task,since:turn?.started,...(turn?.quiet && {quiet:turn.quiet}),...(turn?.pauses && {pauses:true}),...words};
  if (turn?.quiet?.kind === 'limit') return {state:'limited',quiet:turn.quiet,...words};
  const stopped = turn?.notice === 'Stopped.';
  return {state:'idle',stopped,...(wait && !stopped && {wait}),...words};
}
function isSilent({state,quiet}) {
  return state === 'limited' || state === 'working' && !!quiet && (quiet.kind === 'limit' || quiet.silent >= SILENCE);
}
// Nothing shows for an agent that sleeps, and for a finished reply that the user has seen.
function shown(agent, {awake = true,unread = false} = {}) {
  if (!awake) return '';
  if (agent.state === 'idle') return unread ? 'done' : agent.wait ? 'waiting' : '';
  return isSilent(agent) ? 'frozen' : agent.pauses && agent.state === 'working' ? 'waiting' : agent.state;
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
  if (quiet?.kind === 'limit') return `Limit until ${quiet.until}.${quiet.continues ? ' Continues by itself.' : ''}`;
  if (quiet?.kind === 'model') return 'No response from the model for ' + minutes(quiet.silent);
  if (quiet) return `Running ${quiet.what} · ${minutes(quiet.ran)}`
    + (quiet.silent >= 60 ? `, no output for ${minutes(quiet.silent)}` : '');
  return step || 'Thinking';
}
function fact(agent, {awake = true,unread = false} = {}) {
  if (!awake) return 'Asleep. A message wakes the agent.';
  // The sidebar has no room for a command.
  if (agent.state === 'working') return doing({...agent,step:agent.task});
  if (agent.login) return LOGIN;
  if (agent.state === 'limited') return doing(agent);
  if (agent.state === 'needs') return isPermission(agent.waits) ? 'Asks for permission' : ASKS;
  if (agent.state === 'failed') return failure(agent);
  return unread ? 'Finished, not read yet' : agent.wait ?? '';
}
/** Any other request of the agent is a question with answers. */
const isPermission = waits => !waits.answers;
function news(agent) {
  if (agent.login) return LOGIN;
  if (agent.state === 'needs') {
    const {text,command,about} = agent.waits;
    return command ? 'Asks to run: ' + command : [text,about].filter(Boolean).join(' · ');
  }
  return failure(agent);
}
module.exports = {agentOf,isSilent,shown,mostUrgent,word,doing,fact,news,minutes,faultOf,ASKS,SILENCE};
