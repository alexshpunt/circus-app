// The sound of a text that the user wants to hear. It can be long, and a service takes at most 1,000 letters at once, so
// it comes in pieces. All pieces are made at once: the first one sounds soon, and the whole sound is there early.
const {split} = require('./written-speech');

// The sentences of a piece come together up to the first number, and one sentence can be as long as the second.
const USUAL = 600,MOST = 900;
// A service refuses more requests at once.
const AT_ONCE = 3;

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

/**
 * idOf(words): the name of the kept sound of some words. make(words, id): resolves with {src, said}.
 * Returns what the speaker takes as the sentences of a message, see early-speech.js.
 */
module.exports = function createReading(words, idOf, make) {
  const pieces = piecesOf(words),sounds = pieces.map(() => Promise.withResolvers());
  // The fault of a piece counts when its turn comes.
  for (const {promise} of sounds) promise.catch(() => {});
  let next = 0,isBegun = false,isStopped = false;
  async function work() {
    while (next < pieces.length) {
      const index = next++;
      try { sounds[index].resolve(await make(pieces[index],idOf(pieces[index]))); }
      catch (error) {
        sounds[index].reject(error);
        // What fails once fails for all, and each request can cost money.
        while (next < pieces.length) sounds[next++].reject(error);
      }
    }
  }
  function begin() {
    if (isBegun || isStopped) return;
    isBegun = true;
    for (let worker = 0; worker < AT_ONCE; worker++) work();
  }
  return {
    begin,
    isOver:() => false,
    sound(index) {
      begin();
      return sounds[index]?.promise;
    },
    /** Resolves with {ids, said} of all pieces, for the sound as a whole. Fails after stop() left one out. */
    async all() {
      begin();
      const made = await Promise.all(sounds.map(({promise}) => promise));
      // No state: it only ends a sound that nobody waits for.
      if (made.includes(undefined)) throw new Error('The reading was stopped.');
      const said = made.some(sound => sound.said) ? made.map(({said},index) => said ?? pieces[index]).join(' ') : undefined;
      return {ids:pieces.map(idOf),said};
    },
    stop() {
      isStopped = true;
      while (next < pieces.length) sounds[next++].resolve();
    }
  };
};
