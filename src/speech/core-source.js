// The transcription of the app: the commands circus voice of Circus Core on this computer. The models, the keys and the
// settings are there, and an agent can change them too. The interface is that of speech/source.js.
const {toBase64} = require('real/keep-file');
const LOADING_MS = 500;
const NOBODY = 'nobody';

/** link: the connection to the agent host of this computer. Each chat has a source of its own, because it ends with its window. */
module.exports = function connectTranscription(link) {
  const watchers = new Set();
  let state = {used:null,models:[],services:[]},reading;

  function take(told) {
    state = {used:told.used === NOBODY ? null : told.used,models:told.models,services:told.services,judge:told.settings?.turns?.judge ?? 'agent',hasChime:told.settings?.turns?.chime !== false};
    for (const watcher of [...watchers]) watcher();
    if (state.models.some(({loaded}) => loaded !== undefined)) setTimeout(read,LOADING_MS);
    return state;
  }
  async function run(...words) {
    await link.opened;
    return link.command(['voice',...words]);
  }
  const change = async (...words) => take(await run(...words));
  function read() {
    reading ??= change('show').catch(error => {
      state = {...state,problem:error.message};
      for (const watcher of [...watchers]) watcher();
      return state;
    }).finally(() => {reading = undefined});
    return reading;
  }
  // The first source is there to be used. Later ones wait until the user chooses them.
  async function finish(id) {
    if (!state.used) await change('use',id);
  }
  read();
  // The host can come later than this page.
  link.whenOpen(read);
  // An agent or the user can change the file of the settings meanwhile.
  window.addEventListener('focus',read);
  return {
    state:() => state,
    /** The state of this moment. */
    latest:read,
    watch(watcher) {
      watchers.add(watcher);
      return () => watchers.delete(watcher);
    },
    use:id => change('use',id ?? NOBODY),
    async download(id) {
      const loaded = change('download',id);
      loaded.catch(() => {});
      setTimeout(read,LOADING_MS);
      const {models} = await loaded;
      if (models.find(model => model.id === id).isReady) await finish(id);
    },
    cancel:id => change('cancel',id),
    remove:id => change('forget',id),
    async save({id,key,model,address}) {
      const given = Object.entries({key,model,address}).filter(([,value]) => value).flatMap(([name,value]) => ['--' + name,value]);
      await change('connect',id,...given);
      await finish(id);
    },
    /** What is left at each service with a key: {services: [{id, text, page, problem}]}. */
    credit:() => run('credit'),
    /** How a conversation finds the end of a thought: {judge, judges: [{id, name, isReady}]}. */
    turns:() => run('turns'),
    /** judge: agent, nobody or a service, which needs its key once. */
    async setTurns({judge,key,hasChime}) {
      const told = await run('turns',...(judge ? [judge] : []),...(key ? ['--key',key] : []),...(hasChime === undefined ? [] : ['--chime',hasChime ? 'on' : 'off']));
      await read();
      return told;
    },
    /** Whether these words of the user are a complete thought. Only with a service as the judge in the state. */
    isFinished:async words => (await run('finished','--',words)).isFinished,
    /** Resolves with the words of a WAV recording, or with an empty text. by: {source, model} instead of the chosen one. */
    async transcribe(file, by) {
      await link.opened;
      return (await link.transcribe(await toBase64(file),by)).text.trim();
    }
  };
};
