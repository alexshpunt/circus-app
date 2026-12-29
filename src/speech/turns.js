// Finds in the sound of a microphone where the user speaks. The numbers come from talks with an agent in a terminal: a
// whisper, a click and a breath start nothing, and a pause for thought does not end the turn.
const {createDetector} = require('speech/detector');
const BEFORE = 16; // frames of 32 ms from before the first sure word, so that it is whole
const VOTES = 6,NEEDED = 4; // 128 ms of likely speech in 192 ms
const PAUSE = 38,SHORT_PAUSE = 16; // 1.2 s, and 0.5 s between the pieces of a thought
const LONG = 313,BREATH = 6; // after 10 s of speech a pause of 0.2 s ends a piece, so that the words do not wait too long
const AFTER = 8;
// A mark of the user parts a turn between two words: 128 ms of quiet, because the closed lips of a "p" are shorter. It looks
// back for 1 s and then waits. In a noise without a pause the quietest moment has to do.
const GAP = 4,BACK = 31,WAIT = 94;
// The lowest probability, and the lowest power for samples from -1 to 1. Inside a turn a quiet end of a word counts too.
const START = {probability:.75,power:125 / 32768},GO_ON = {probability:.35,power:75 / 32768};

/**
 * began() runs when the user starts to speak, and ended(samples, isCut) after the pause. inPieces: a short pause ends it already.
 * Returns {push(frame) for the frames in their order, see detector.js, rest() for the samples of a turn without its pause,
 * cut(done)}. cut() parts the turn near this moment, so that no word breaks: ended() gets the words before it with isCut,
 * done() runs, and what follows is a new turn.
 */
module.exports = function createTurns({began,ended,inPieces,probabilityOf = createDetector()}) {
  const pauseNow = () => !inPieces ? PAUSE : frames.length > LONG ? BREATH : SHORT_PAUSE;
  let frames = [],heard = [],votes = [],isTalking = false,quiet = 0;
  // {done, waited: frames} while a mark waits for the end of a word.
  let cuts = [];
  function take(turn) {
    const samples = new Float32Array(turn.reduce((sum,frame) => sum + frame.length,0));
    let at = 0;
    for (const frame of turn) {
      samples.set(frame,at);
      at += frame.length;
    }
    isTalking = false;
    frames = [];
    heard = [];
    votes = [];
    return samples;
  }
  function finishCuts() {
    const all = cuts;
    cuts = [];
    for (const {done} of all) done();
  }
  function split(at) {
    const before = heard.slice(0,at),after = heard.slice(at),later = frames.slice(at);
    // Only the quiet before the first word: the whole turn comes after the mark.
    if (before.every(({isQuiet}) => isQuiet)) return finishCuts();
    ended(take(frames.slice(0,at)),true);
    finishCuts();
    const last = after.findLastIndex(({isQuiet}) => !isQuiet);
    isTalking = last >= 0;
    frames = isTalking ? later : later.slice(-BEFORE);
    heard = after.slice(-frames.length);
    quiet = after.length - 1 - last;
    if (isTalking) began();
  }
  /** The middle of the last pause between words. from: how many frames back it looks. */
  function findGap(from) {
    for (let end = heard.length; end - GAP >= Math.max(0,heard.length - from); end--)
      if (heard.slice(end - GAP,end).every(({isQuiet}) => isQuiet)) return end - GAP / 2;
  }
  function findQuietest() {
    const from = Math.max(1,heard.length - BACK - WAIT);
    return heard.reduce((best,{power},i) => i >= from && power < heard[best].power ? i : best,heard.length - 1);
  }
  function cutNow() {
    const at = findGap(cuts[0].waited ? GAP : BACK) ?? (cuts[0].waited >= WAIT ? findQuietest() : undefined);
    if (at) split(at);
    else cuts[0].waited++;
  }
  function push(frame) {
    const probability = probabilityOf(frame),power = Math.sqrt(frame.reduce((sum,sample) => sum + sample * sample,0) / frame.length);
    const isSpeech = least => probability >= least.probability && power >= least.power;
    frames.push(frame);
    heard.push({power,isQuiet:!isSpeech(GO_ON)});
    if (!isTalking) {
      frames = frames.slice(-BEFORE);
      heard = heard.slice(-BEFORE);
      votes = [...votes,isSpeech(START)].slice(-VOTES);
      if (votes.filter(Boolean).length < NEEDED) return;
      isTalking = true;
      quiet = 0;
      return began();
    }
    quiet = isSpeech(GO_ON) ? 0 : quiet + 1;
    if (quiet >= pauseNow()) {
      ended(take(frames.slice(0,frames.length - quiet + AFTER)),!!cuts.length);
      finishCuts();
    } else if (cuts.length) cutNow();
  }
  function cut(done) {
    if (!isTalking) return done();
    cuts.push({done,waited:0});
    if (cuts.length === 1) cutNow();
  }
  return {push,cut,rest:() => isTalking ? take(frames) : undefined};
};
