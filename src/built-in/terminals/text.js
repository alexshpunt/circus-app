// What the user reads about a terminal.
const nameOf = ({name,command,id}) => name || command.trim().split('\n')[0] || id;

function toDuration(ms) {
  const seconds = Math.max(0,Math.floor(ms / 1000)),minutes = Math.floor(seconds / 60),hours = Math.floor(minutes / 60);
  if (hours) return `${hours} h ${minutes % 60} min`;
  return minutes ? minutes + ' min' : seconds + ' s';
}
/** A terminal that somebody stopped has no exit code. One of the user leaves the list then, so there it is a crash. */
const outcomeOf = ({exit,isOwn}) => exit !== undefined ? 'exit ' + exit : isOwn ? 'failed' : 'stopped';

/** now: the time of the chat. isStopping: the user pressed Stop, and the terminal still runs. */
function factsOf(terminal, now, isStopping) {
  const {machine,began,end,isRunning,isOwn} = terminal;
  const state = isStopping ? 'Stopping…' : !isRunning && outcomeOf(terminal);
  return [isOwn && 'Yours',state,machine,toDuration((isRunning ? now : end) - began)].filter(Boolean).join(' · ');
}

module.exports = {nameOf,factsOf};
