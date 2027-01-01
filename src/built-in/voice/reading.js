// The sound of an answer that the user wants to hear. The answer can be long, and a service takes at most 1,000 letters
// at once, so it comes in pieces, and each one is made shortly before it sounds.
const {split} = require('./written-speech');

// The sentences of a piece come together up to the first number, and one sentence can be as long as the second.
const USUAL = 600,MOST = 900;

/** A sentence that is too long for one piece breaks between two words. */
function cut(sentence) {
  const parts = [];
  while (sentence.length > MOST) {
    const space = sentence.lastIndexOf(' ',MOST),at = space > MOST/2 ? space : MOST;
    parts.push(sentence.slice(0,at));
    sentence = sentence.slice(at).trim();
  }
  return [...parts,sentence];
}
function piecesOf(words) {
  const sentences = split(words,true).flatMap(cut);
  // The first piece is one sentence, so that the voice begins soon.
  const pieces = sentences.splice(0,1);
  let piece = '';
  for (const sentence of sentences) {
    if (piece && piece.length + sentence.length >= USUAL) {
      pieces.push(piece);
      piece = '';
    }
    piece += piece ? ` ${sentence}` : sentence;
  }
  return piece ? [...pieces,piece] : pieces;
}

/** make(words): resolves with {src}. Returns what the speaker takes as the sentences of a message, see early-speech.js. */
module.exports = function createReading(words, make) {
  const pieces = piecesOf(words),sounds = [];
  let isStopped = false;
  const take = index => index < pieces.length ? sounds[index] ??= make(pieces[index]) : undefined;
  /** A fault of a piece counts when its turn comes. */
  const prepare = index => take(index)?.catch(() => {});
  return {
    begin:() => {prepare(0)},
    isOver:() => false,
    async sound(index) {
      const sound = await take(index);
      // The next piece comes while this one sounds.
      if (sound && !isStopped) prepare(index + 1);
      return sound;
    },
    stop:() => {isStopped = true}
  };
};
