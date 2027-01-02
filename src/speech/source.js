// Who turns recordings into text. The app keeps the models and the keys, and the page gets no key back.
// Without the app the chats of a page share a sample, so that the prototype shows every step.
const {PROGRAM} = require('speech/super-whisper');
const STEP_MS = 200,CHECK_MS = 900,MEGABYTES_A_STEP = 9;

const MODELS = [
  {id:'gigaam-v4',name:'GigaAM v4',about:'Russian and English. The fewest mistakes in Russian, and the fastest here.',megabytes:255},
  {id:'parakeet-v3',name:'Parakeet v3',about:'25 European languages, also Russian.',megabytes:740},
  {id:'whisper-turbo',name:'Whisper large v3 turbo',about:'99 languages. Slow without a graphics card.',megabytes:886}
];
// hour: dollars for an hour of speech.
const SERVICES = [
  {id:'openrouter',name:'OpenRouter',about:'One key for the models of OpenAI, Google, Mistral, ElevenLabs and others.',keyPage:'openrouter.ai/keys',models:[
    {id:'openai/gpt-transcribe',name:'OpenAI GPT Transcribe',hour:.27},
    {id:'mistralai/voxtral-mini-transcribe-3-1',name:'Mistral Voxtral Mini 3.1',hour:.21},
    {id:'elevenlabs/scribe-v3',name:'ElevenLabs Scribe v3',hour:.2},
    {id:'cohere/transcribe-2',name:'Cohere Transcribe 2',hour:.09}
  ]},
  {id:'openai',name:'OpenAI',about:'The key of your OpenAI account. A ChatGPT subscription has no such key.',keyPage:'platform.openai.com/api-keys',
    models:[{id:'gpt-transcribe',name:'GPT Transcribe',hour:.27}]},
  {id:'server',name:'Own server',about:'Your gateway or your model on another computer.'}
];

const SAMPLE_CREDIT = [
  {id:'openrouter',text:'$12.40 left. This key can spend $3.00 more of its limit of $10.00.',page:'https://openrouter.ai/settings/credits'},
  {id:'openai',text:'OpenAI shows the balance only on its website.',page:'https://platform.openai.com/settings/organization/billing'}
];

function createSample() {
  const watchers = new Set(),wait = time => new Promise(resolve => setTimeout(resolve,time));
  let used = null,judge = 'agent',hasChime = true;
  const judges = [{id:'typesafe',name:'TypeSafe',isReady:false},{id:'openrouter',name:'OpenRouter',isReady:false}];
  const models = MODELS.map(model => ({...model,isReady:false})),services = SERVICES.map(service => ({...service,isReady:false}));
  const find = id => [...models,...services].find(source => source.id === id);
  const tell = () => {for (const watcher of watchers) watcher()};
  // The first source is there to be used. Later ones wait until the user chooses them.
  function finish(source) {
    source.isReady = true;
    used ??= source.id;
    tell();
  }
  return {
    state:() => ({used,models,services,programs:[PROGRAM],judge,hasChime}),
    latest:async () => ({used,models,services,programs:[PROGRAM]}),
    async transcribe() {
      await wait(CHECK_MS);
      return 'Look at the errors of the payment page first.';
    },
    watch(watcher) {
      watchers.add(watcher);
      return () => watchers.delete(watcher);
    },
    credit:async () => {
      await wait(CHECK_MS);
      return {services:SAMPLE_CREDIT};
    },
    turns:async () => ({judge,judges}),
    async setTurns({key,...given}) {
      const service = judges.find(({id}) => id === given.judge);
      if (service && !service.isReady) {
        await wait(CHECK_MS);
        if (!key || key.length < 8) throw new Error(`${service.name} does not accept this key.`);
        service.isReady = true;
      }
      ({judge = judge,hasChime = hasChime} = given);
      tell();
      return {judge,judges};
    },
    async use(id) {
      used = id;
      tell();
    },
    async download(id) {
      const model = find(id);
      model.loaded = 0;
      tell();
      while (model.loaded < model.megabytes) {
        await wait(STEP_MS);
        if (model.loaded === undefined) return;
        model.loaded = Math.min(model.megabytes,model.loaded + MEGABYTES_A_STEP);
        tell();
      }
      delete model.loaded;
      finish(model);
    },
    async cancel(id) {
      delete find(id).loaded;
      tell();
    },
    async remove(id) {
      const source = find(id);
      source.isReady = false;
      if (used === id) used = null;
      tell();
    },
    /** Asks the service whether it takes the key, which costs nothing, and keeps it. */
    async save({id,key,model,address}) {
      await wait(CHECK_MS);
      const service = find(id);
      if (key && key.length < 8) throw new Error(`${service.name} does not accept this key.`);
      Object.assign(service,{model,...(address && {address})});
      finish(service);
    }
  };
}

// The app asks Circus Core, see core-source.js. It must not show the sample.
function sourceOf(host) {
  if (host.agents) return require('speech/super-whisper')(require('speech/core-source')(host.agents),host.superWhisper);
  return host.native ? null : host.sampleTranscription ??= createSample();
}
/** chat(): the ID of the chat. forChat: who makes the text there, see chat-source.js. */
module.exports = (host, chat) => {
  const service = sourceOf(host);
  // The service outlives the page of a chat.
  const source = service && {...service,watch(run) {
    const stop = service.watch(run);
    window.addEventListener('pagehide',stop);
    return stop;
  }};
  return source && {...source,playChime:require('speech/chime'),forChat:require('speech/chat-source')({source,chat})};
};
