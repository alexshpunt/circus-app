// The recorder of the Windows app: a process of its own, which a slow page does not hold up. Each recording is a file on this
// computer from its first sound on, see windows/RecorderDesk.cs.
const {loudnessOf} = require('speech/loudness');

// The names are those of the browser, so the row tells the same reasons for both recorders, see reasonOf() in sound-row.js.
const named = (name, text) => Object.assign(new Error(text),{name});
const FAILURES = {
  denied:text => named('NotAllowedError',text),
  absent:text => named('NotFoundError',text),
  silent:() => new Error('The microphone gives no sound.'),
  disk:text => new Error(`Circus cannot write the recording: ${text}`),
  other:text => new Error(`The microphone did not open: ${text}`),
  // No state: the page records itself then, see recorder.js.
  recorder:() => named('NoRecorder','The recorder of Circus does not answer.')
};
const failureOf = ({reason,message}) => FAILURES[reason](message);

/**
 * recordings: the service of the app, see connectRecordings() in windows.js. Resolves after the first sound. The same as in
 * recorder.js, and `name` is the one of the file, which stays for a day.
 */
module.exports = async function startInApp(recordings) {
  const {name,problem} = await recordings.ask('start');
  if (problem) throw failureOf(problem);
  return {
    name,
    level:() => loudnessOf(recordings.power(name)),
    async stop() {
      const {problem} = await recordings.ask('stop',{name});
      if (problem) throw failureOf(problem);
      const file = await fetch(recordings.address(name));
      // No state: only another program can delete the file in this moment.
      if (!file.ok) throw new Error('The recording is gone.');
      return file.blob();
    },
    cancel() {recordings.ask('drop',{name})},
    leave() {recordings.ask('stop',{name})}
  };
};
