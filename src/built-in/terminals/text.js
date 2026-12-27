// What the user reads about a terminal.
const nameOf = ({name,command,id}) => name || command.trim().split('\n')[0] || id;

function toDuration(ms) {
  const seconds = Math.max(0,Math.floor(ms / 1000)),minutes = Math.floor(seconds / 60),hours = Math.floor(minutes / 60);
  if (hours) return `${hours} h ${minutes % 60} min`;
  return minutes ? minutes + ' min' : seconds + ' s';
}
/** A terminal that somebody stopped has no exit code. */
const outcomeOf = ({exit}) => exit === undefined ? 'stopped' : 'exit ' + exit;

/** now: the time of the chat. isStopping: the user pressed Stop, and the terminal still runs. */
function factsOf(terminal, now, isStopping) {
  const {machine,began,end,isRunning} = terminal;
  const state = isStopping ? 'Stopping…' : !isRunning && outcomeOf(terminal);
  return [state,machine,toDuration((isRunning ? now : end) - began)].filter(Boolean).join(' · ');
}

module.exports = {nameOf,factsOf};
