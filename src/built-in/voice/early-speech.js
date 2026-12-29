// The sentences of one spoken message, also while the agent still writes them. Each one gets a sound of its own at once.
const {split} = require('./written-speech');

/** make(text, id): resolves with {src, said} and keeps the sound under this ID. */
module.exports = function createEarlySpeech(make) {
  const parts = [];
  let isWhole = false,isMaking = false,isOver = false,grown = Promise.withResolvers();
  function soundOf(part) {
    if (!part.sound) {
      part.sound = make(part.text,part.id);
      part.sound.catch(() => {part.hasFailed = true});
    }
    return part.sound;
  }
  /** What the text has after the parts. Undefined: it is the text of another message. */
  function restOf(text) {
    let rest = text;
    for (const part of parts) {
      rest = rest.trimStart();
      if (!rest.startsWith(part.text)) return;
      rest = rest.slice(part.text.length);
    }
    return isWhole && rest.trim() ? undefined : rest;
  }
  function grow(sentences, isLast) {
    if (isWhole) return;
    for (const text of sentences.slice(parts.length)) {
      const part = {text,id:crypto.randomUUID()};
      parts.push(part);
      if (isMaking && !isOver) soundOf(part);
    }
    isWhole = isLast;
    grown.resolve();
    grown = Promise.withResolvers();
  }
  return {
    /** sentences: all that are known, from the first one. isLast: no more come. */
    grow,
    fits:text => restOf(text) !== undefined,
    /** The agent sent the message, so all of its text is known. */
    complete:text => grow([...parts.map(({text}) => text),...split(restOf(text) ?? '',true)],true),
    /** From now on each sentence gets its sound. */
    begin() {
      isMaking = true;
      if (!isOver) for (const part of parts) soundOf(part);
    },
    /** Nobody speaks the sentences any more. The message as a whole can still get its sound. */
    stop() {
      isOver = true;
      for (const part of parts) if (part.hasFailed) Object.assign(part,{sound:undefined,hasFailed:false});
    },
    isOver:() => isOver,
    /** Resolves with the sound of a sentence as soon as it is there, or with nothing after the last one. */
    async sound(index) {
      while (!parts[index] && !isWhole) await grown.promise;
      return parts[index] && soundOf(parts[index]);
    },
    /** Resolves with {ids, said} of the sounds, for the message as a whole. */
    async all() {
      const sounds = await Promise.all(parts.map(soundOf));
      return {ids:parts.map(({id}) => id),said:sounds.some(({said}) => said) ? sounds.map(({said},index) => said ?? parts[index].text).join(' ') : undefined};
    }
  };
};
