// How loud a player sounds now. The player keeps its own way to the speakers, so a second reading of the sound tells it.
const RATE = 8000,MOMENT = RATE / 20;
const LOUD = 4; // speech has about a quarter of the full power

/** Returns level(player), from 0 to 1. It is 0 until the sound is read. */
module.exports = function createSoundLevel() {
  const sounds = new WeakMap();
  async function read(player, sound) {
    const bytes = Uint8Array.from(atob(player.src.slice(player.src.indexOf(',') + 1)),character => character.charCodeAt(0));
    sound.samples = (await new OfflineAudioContext(1,1,RATE).decodeAudioData(bytes.buffer)).getChannelData(0);
  }
  return player => {
    if (sounds.get(player)?.src !== player.src) {
      const sound = {src:player.src};
      sounds.set(player,sound);
      // Without it only the drawing stays quiet.
      read(player,sound).catch(error => console.warn('The sound has no level:',error));
    }
    const from = Math.floor(player.currentTime * RATE),part = sounds.get(player).samples?.subarray(from,from + MOMENT);
    return part?.length ? Math.min(1,LOUD * Math.sqrt(part.reduce((sum,sample) => sum + sample * sample,0) / part.length)) : 0;
  };
};
