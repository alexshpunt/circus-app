// The open microphone of a conversation. The browser takes the voice of the agent out of its sound, so the user can speak
// against it without headphones.
const {RATE} = require('speech/recorder');
const {loudness} = require('speech/loudness');
const {FRAME} = require('speech/detector');
const createTurns = require('speech/turns');

// Runs in the thread of the sound, which gives 128 samples at a time.
const COLLECTOR = `registerProcessor('frames',class extends AudioWorkletProcessor {
  frame = new Float32Array(${FRAME});
  filled = 0;
  process([[sound = []]]) {
    for (const sample of sound) {
      this.frame[this.filled++] = sample;
      if (this.filled < this.frame.length) continue;
      this.port.postMessage(this.frame);
      this.filled = 0;
    }
    return true;
  }
});`;

/**
 * began() runs when the user starts to speak, ended(samples, isCut) after a pause, and lost() when the microphone is
 * gone. inPieces, isCut: see turns.js. Fails without a microphone. Returns {level(), cut(done), close()}.
 */
module.exports = async function openEar({began,ended,lost,inPieces}) {
  const stream = await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
  const context = new AudioContext({sampleRate:RATE}),code = URL.createObjectURL(new Blob([COLLECTOR],{type:'text/javascript'}));
  let level = 0;
  function close() {
    for (const track of stream.getTracks()) track.stop();
    if (context.state !== 'closed') context.close();
  }
  try {
    await context.audioWorklet.addModule(code);
  } catch (error) {
    close();
    throw error;
  } finally { URL.revokeObjectURL(code); }
  const hear = createTurns({began,ended,inPieces}),collector = new AudioWorkletNode(context,'frames',{numberOfOutputs:0});
  collector.port.onmessage = ({data}) => {
    if (context.state === 'closed') return;
    level = loudness(data);
    hear.push(data);
  };
  context.createMediaStreamSource(stream).connect(collector);
  stream.getTracks()[0].addEventListener('ended',lost);
  return {
    /** How loud it is now, from 0 to 1. */
    level:() => level,
    cut:hear.cut,
    /** Gives the samples of a sentence without its pause, if the user speaks now. */
    close() {
      close();
      return hear.rest();
    }
  };
};
