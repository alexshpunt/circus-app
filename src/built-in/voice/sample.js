// A spoken sample of a voice, so that the user hears it before the choice. A press during the sound stops it.
const TEXT = 'Hello! The tests passed, and the update is ready. Привет! Тесты прошли, обновление готово.';

/** speech(): see speech.js. changed(): the sample began or ended. failed(reason): nobody spoke. */
module.exports = function createSample({speech,changed,failed}) {
  const player = new Audio();
  // The sample that the user waits for or hears: {name}.
  let now;
  function end(own) {
    if (now !== own) return;
    now = undefined;
    changed();
  }
  player.onended = () => end(now);
  return {
    /** The name of the sample that sounds or comes, or undefined. */
    playing:() => now?.name,
    stop() {
      now = undefined;
      player.pause();
    },
    /** who: {model, voice}, or undefined for the voice of the settings. */
    async play(name, who) {
      this.stop();
      const own = now = {name};
      changed();
      try {
        const {src} = await speech().make(TEXT,{who});
        if (now !== own) return;
        player.src = src;
        player.defaultPlaybackRate = player.playbackRate = speech().state().speed;
        await player.play();
      } catch (error) {
        if (now !== own) return;
        end(own);
        failed(error.message);
      }
    }
  };
};
