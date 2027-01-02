// The prototype never asks for the microphone, so its recordings are a hum. The app has recorder.js in this place.
const {toWav,RATE} = require('speech/recorder');
const BAR_MS = 80,HUM_HZ = 180,LOUD = .2,SHORTEST = .3,LONGEST = 60;

/** A level from 0 to 1 that looks like speech: words with short pauses. */
function sampleLevel(n) {
  return Math.sin(n / 9) < -.62 ? .06 : .2 + .8 * Math.abs(Math.sin(n * 1.7) * Math.cos(n * .37));
}

/** The same as in recorder.js. */
async function startRecorder() {
  const began = performance.now();
  let bars = 0;
  return {
    level:() => sampleLevel(++bars),
    async stop() {
      const seconds = Math.max(SHORTEST,Math.min((performance.now() - began) / 1000,LONGEST));
      const hum = (_, i) => LOUD * sampleLevel(Math.floor(i / RATE * 1000 / BAR_MS)) * Math.sin(i / RATE * HUM_HZ * 2 * Math.PI);
      return toWav(Float32Array.from({length:Math.round(RATE * seconds)},hum),RATE);
    },
    cancel() {},
    leave() {}
  };
}

module.exports = {startRecorder,sampleLevel};
