// Finds in the sound of a microphone where the user speaks. The numbers come from talks with an agent in a terminal: a
// whisper, a click and a breath start nothing, and a pause for thought does not end the turn.
const {createDetector} = require('speech/detector');
const BEFORE = 16; // frames of 32 ms from before the first sure word, so that it is whole
const VOTES = 6,NEEDED = 4; // 128 ms of likely speech in 192 ms
const PAUSE = 38,SHORT_PAUSE = 16; // 1.2 s, and 0.5 s between the pieces of a thought
const LONG = 313,BREATH = 6; // after 10 s of speech a pause of 0.2 s ends a piece, so that the words do not wait too long
const AFTER = 8;
// The lowest probability, and the lowest power for samples from -1 to 1. Inside a turn a quiet end of a word counts too.
const START = {probability:.75,power:125 / 32768},GO_ON = {probability:.35,power:75 / 32768};

/**
 * began() runs when the user starts to speak, and ended(samples) after the pause. inPieces: a short pause ends it already.
 * Returns {push(frame) for the frames in their order, see detector.js, rest() for the samples of a turn without its pause}.
 */
module.exports = function createTurns({began,ended,inPieces,probabilityOf = createDetector()}) {
  const pauseNow = () => !inPieces ? PAUSE : frames.length > LONG ? BREATH : SHORT_PAUSE;
  let frames = [],votes = [],isTalking = false,quiet = 0;
  function take(turn) {
    const samples = new Float32Array(turn.reduce((sum,frame) => sum + frame.length,0));
    let at = 0;
    for (const frame of turn) {
      samples.set(frame,at);
      at += frame.length;
    }
    isTalking = false;
    frames = [];
    votes = [];
    return samples;
  }
  function push(frame) {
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
    if (quiet >= pauseNow()) ended(take(frames.slice(0,frames.length - quiet + AFTER)));
  }
  return {push,rest:() => isTalking ? take(frames) : undefined};
};
