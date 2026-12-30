// A microphone that a check speaks into at the right moment. The one of Chromium plays a file from the start of each conversation,
// so a check with it waits for the pauses of the file, and on a slow machine the user speaks too early.
const {phrase,HEARD} = require('./wav.cjs');

/**
 * Gives the chat this microphone until the page loads again. Everything after it is real: the sound of the browser, the
 * detector of speech and the recording.
 * @returns {Promise<(sound?: Float32Array) => Promise<void>>} say(): the user begins to speak. It needs an open microphone.
 */
module.exports = async function giveVoice(app) {
  const chat = app.locator('#input');
  await chat.evaluate((_,rate) => {
    let context,microphone;
    navigator.mediaDevices.getUserMedia = async () => {
      context ??= new AudioContext({sampleRate:rate});
      microphone = context.createMediaStreamDestination();
      // Without a source the microphone gives no sound at all, not even silence.
      const quiet = new ConstantSourceNode(context,{offset:0});
      quiet.connect(microphone);
      quiet.start();
      return microphone.stream;
    };
    window.speakToMicrophone = samples => {
      const buffer = context.createBuffer(1,samples.length,rate),voice = new AudioBufferSourceNode(context,{buffer});
      buffer.copyToChannel(new Float32Array(samples),0);
      voice.connect(microphone);
      voice.start();
    };
  },HEARD);
  return (sound = phrase()) => chat.evaluate((_,samples) => window.speakToMicrophone(samples),[...sound]);
};
