// Collects what the user says in a conversation until the thought is complete. Each short pause gives a piece, whose words
// are there while the user still speaks. Then a judge reads all words so far, so a pause for thought sends nothing.
const MOST_MS = 6000; // of silence after an incomplete thought, so that it does not wait forever
const WITHOUT_JUDGE_MS = 700; // with the pause of the piece as long as the pause of a conversation without a judge

function join(pieces) {
  const all = new Float32Array(pieces.reduce((sum,{samples}) => sum + samples.length,0));
  let at = 0;
  for (const {samples} of pieces) {
    all.set(samples,at);
    at += samples.length;
  }
  return all;
}
/**
 * transcribe(samples): resolves with the words. isFinished(words): resolves with true for a complete thought.
 * send(samples, words, goesOn, files): words is a promise, which gives undefined when nobody could read a piece. goesOn: a mark of
 * the user parts the thought here. files: what keep(samples) gave for each piece, because a thought can wait long. forget(files):
 * they had no words. clock: {after, cancel}.
 */
module.exports = function createThought({transcribe,isFinished,send,clock,keep,forget}) {
  let pieces = [],timer,turn = 0;
  const wordsOf = async given => {
    const words = await Promise.all(given.map(piece => piece.words));
    return words.includes(undefined) ? undefined : words.filter(Boolean).join(' ');
  };
  const filesOf = given => given.map(piece => piece.file);
  function add(samples) {
    // No state: the states have no microphone, so no piece comes. checks/conversation.cjs speaks some.
    pieces.push({samples,file:keep(samples),words:transcribe(samples).catch(error => {console.warn('A piece has no words:',error)})});
  }
  function sendAll(goesOn = false) {
    clock.cancel(timer);
    turn++;
    const given = pieces;
    pieces = [];
    if (given.length) send(join(given),wordsOf(given),goesOn,filesOf(given));
  }
  async function consider() {
    const own = ++turn,words = await wordsOf(pieces);
    if (own !== turn) return;
    // Sound without words is no message. What nobody could read goes, and the way of a message tells the reason.
    if (words === '') {
      forget(filesOf(pieces));
      pieces = [];
    } else if (words === undefined) sendAll();
    else {
      let wait = WITHOUT_JUDGE_MS;
      try { wait = await isFinished(words) ? 0 : MOST_MS; } catch (error) { console.warn('Nobody told whether the thought is complete:',error); }
      if (own !== turn) return;
      if (wait) timer = clock.after(() => sendAll(),wait); else sendAll();
    }
  }
  return {
    /** The user speaks again. */
    began() {
      clock.cancel(timer);
      turn++;
    },
    ended(samples) {
      clock.cancel(timer);
      add(samples);
      consider();
    },
    /** What the user said before a mark goes at once. samples: the words that nobody added yet, if there are some. */
    part(samples) {
      if (samples) add(samples);
      sendAll(true);
    },
    /** The conversation ends. rest: the samples of a sentence without its pause, if there are some. */
    finish(rest) {
      if (rest) add(rest);
      sendAll();
    },
    /** Something that the user said waits for its end. */
    isOpen:() => !!pieces.length
  };
};
