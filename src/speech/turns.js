// Finds in the sound of a microphone where the user speaks. The numbers come from talks with an agent in a terminal: a
// whisper, a click and a breath start nothing, and a pause for thought does not end the turn.
const {createDetector} = require('speech/detector');
const BEFORE = 16; // frames of 32 ms from before the first sure word, so that it is whole
const VOTES = 6,NEEDED = 4; // 128 ms of likely speech in 192 ms
const PAUSE = 38; // 1.2 s
const AFTER = 8;
// The lowest probability, and the lowest power for samples from -1 to 1. Inside a turn a quiet end of a word counts too.
const START = {probability:.75,power:125 / 32768},GO_ON = {probability:.35,power:75 / 32768};

/**
 * began() runs when the user starts to speak, and ended(samples) after the pause. Returns push(frame) for the frames in
 * their order, see detector.js.
 */
module.exports = function createTurns({began,ended,probabilityOf = createDetector()}) {
  let frames = [],votes = [],isTalking = false,quiet = 0;
  return frame => {
    const probability = probabilityOf(frame),power = Math.sqrt(frame.reduce((sum,sample) => sum + sample * sample,0) / frame.length);
    const isSpeech = least => probability >= least.probability && power >= least.power;
    frames.push(frame);
    if (!isTalking) {
      frames = frames.slice(-BEFORE);
      votes = [...votes,isSpeech(START)].slice(-VOTES);
      if (votes.filter(Boolean).length < NEEDED) return;
      isTalking = true;
      quiet = 0;
      return began();
    }
    quiet = isSpeech(GO_ON) ? 0 : quiet + 1;
    if (quiet < PAUSE) return;
    const turn = frames.slice(0,frames.length - PAUSE + AFTER),samples = new Float32Array(turn.length * frame.length);
    turn.forEach((part,i) => samples.set(part,i * frame.length));
    isTalking = false;
    frames = [];
    votes = [];
    ended(samples);
  };
};
