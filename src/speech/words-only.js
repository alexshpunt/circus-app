// Recordings for a field that holds only text. Nobody gets the sound: the words take its place, and the sound goes away.
const createVoiceNotes = require('speech/voice-note');
const {NAME} = require('speech/voice-text');

/**
 * transcription: see speech/source.js. canRecord(): no conversation runs. drop(name): deletes the file that the recorder of the
 * app made. The others: see voice-note.js.
 */
module.exports = function createWordsOnly({transcription,canRecord,drop,...shared}) {
  // The reference of a recording is an object, so the recording goes with the field that has it.
  const kept = new WeakMap();
  function discard(reference) {
    const {recording} = kept.get(reference);
    if (recording) drop(recording);
  }
  return {
    ...createVoiceNotes({...shared,discard,assets:kept,isDeaf:() => true,
      canRecord:() => canRecord() && !!transcription?.forChat.state().used,
      save(file, more) {
        const reference = {};
        kept.set(reference,{name:NAME,file,...more});
        return reference;
      },
      async prepare(reference) {
        const own = kept.get(reference);
        own.words = await transcription.forChat.transcribe(own.file);
      }}),
    /** Returns the text. The sound is not necessary any more. */
    words(reference) {
      discard(reference);
      return kept.get(reference).words.trim();
    }
  };
};
