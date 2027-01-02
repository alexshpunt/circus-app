// Who speaks for the agents, with which voice and where. The settings lie in a file of the core half, which the agents
// can change too, so each use reads them again. The page and the speaker share this one state.

const LOADING_MS = 500;

/** command(words): runs `circus` on this computer and gives its JSON, see core-speech.ts. changed(state): after each new state. */
module.exports = function createSpeech({command,changed}) {
  const watchers = new Set();
  let state,shown,problem = '',reading,downloads = 0;
  function take(next) {
    state = next;
    problem = '';
    tell();
    clearTimeout(reading);
    // An answer from before the download does not know it yet, so it must not end the reading.
    if (downloads || next.here?.some(({loaded}) => loaded !== undefined)) readSoon();
  }
  function readSoon() {
    clearTimeout(reading);
    reading = setTimeout(() => ask().catch(() => {}),LOADING_MS);
  }
  function tell() {
    const now = JSON.stringify([state,problem]);
    if (now === shown) return;
    shown = now;
    if (state) changed(state);
    for (const run of [...watchers]) run();
  }
  const ask = async (words = []) => {
    const next = await command(['voice','speech',...words]);
    take(next);
    return next;
  };
  /** Runs a command that can bring a model. The first one is there to be used. */
  async function bring(words) {
    const isFirst = !state?.models.length;
    await command(['voice',...words]);
    const next = await ask();
    if (isFirst && next.models.length) await ask(['--on']);
  }
  return {
    /** The last known settings, or undefined before the first answer. */
    state:() => state,
    /** Why the settings are not there, or an empty text. */
    problem:() => problem,
    /** Reads the settings. Resolves with them, or with the last known ones after a failure. */
    async read() {
      try { await ask(); } catch (error) {
        problem = error.message;
        tell();
      }
      return state;
    },
    /** options: such as {speed: 1.5} or {off: true}. Fails with the reason. */
    set:options => ask(wordsOf(options)),
    /** Saves a service for the texts and the recordings. Fails when it does not answer. */
    connect:({id,...options}) => bring(['connect',id,...wordsOf(options)]),
    /** Resolves when the model of this computer is there, or after a cancellation. */
    async download(id) {
      downloads++;
      readSoon();
      try { await bring(['download',id]); } finally { downloads--; }
    },
    async cancel(id) {
      await command(['voice','cancel',id]);
      await ask();
    },
    async remove(id) {
      await command(['voice','forget',id]);
      await ask();
    },
    /**
     * Resolves with {src, said} for a text. id: of a message, whose sound is kept. isKept: fails if there is none yet.
     * who: {model, voice} for another voice than the chosen one.
     * parts: the IDs of kept sounds that make the text together, so that nobody pays for it twice. keepsParts: they stay.
     */
    async make(text, {id,isKept,who,parts,keepsParts} = {}) {
      const {data,mimeType,said} = await command(['voice','speak',...wordsOf({id,kept:isKept || undefined,parts:parts?.join(','),'keep-parts':parts && keepsParts || undefined,...who}),'--',text]);
      return {src:`data:${mimeType};base64,${data}`,said};
    },
    /** The IDs of the kept sounds of texts that the user read aloud. */
    kept:async () => (await command(['voice','kept'])).ids ?? [],
    /** What is left at each service with a key, see core-credit.ts. */
    credit:() => command(['voice','credit']),
    /** Returns the way back. */
    watch(run) {
      watchers.add(run);
      return () => watchers.delete(run);
    }
  };
};
function wordsOf(options) {
  return Object.entries(options).filter(([,value]) => value !== undefined)
    .flatMap(([name,value]) => value === true ? [`--${name}`] : [`--${name}`,String(value)]);
}
