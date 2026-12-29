// Speech in the prototype: the settings live in the page, and each voice hums. No text leaves the page.
const VOICES = {
  openrouter:[{id:'elevenlabs/eleven-v4-turbo',name:'ElevenLabs v4 Turbo',minute:.03,voices:['Nikolay','Marina','Sarah']},{id:'google/gemini-3.8-flash-tts',name:'Gemini 3.8 Flash TTS',voices:['Kore','Puck']}],
  openai:[{id:'gpt-realtime-2.1-mini',name:'GPT Realtime 2.1 mini',about:'Sounds natural, but can say a text in other words.',minute:.024,voices:['Marin','Coral','Cedar']}],
  server:[{id:'speech-1',name:'speech-1',voices:['alloy']}]
};
const HERE = [
  {id:'supertonic-3',name:'Supertonic 3',about:'31 languages, also Russian with English words in it. Can put the stress on a wrong syllable.',megabytes:515,voices:['Male 1','Male 2','Female 1','Female 2']},
  {id:'silero-5.5',name:'Silero 5.5',about:'Russian only, with the right stress. Leaves out numbers in digits and English words. Not for commercial use.',megabytes:446,voices:['Eugene','Aidar','Xenia','Kseniya','Baya']}
];
const STEP_MS = 100,STEPS = 20;
const names = {openrouter:'OpenRouter',openai:'OpenAI',server:'Own server'};
const ready = {};
const CREDIT = [
  {id:'openrouter',text:'$12.40 left.',page:'https://openrouter.ai/settings/credits'},
  {id:'openai',text:'OpenAI shows the balance only on its website.',page:'https://platform.openai.com/settings/organization/billing'}
];
const settings = {isOn:false,speed:1,chats:'open',file:'~/.circus/voice.json'};

function state() {
  const models = [['here',HERE.filter(({isReady}) => isReady)],...Object.entries(VOICES).filter(([id]) => ready[id])].flatMap(([service,models]) =>
    models.map(model => ({...model,service,voices:model.voices.map(name => ({id:name,name}))})));
  const model = models.find(({id}) => id === settings.model) ?? models[0];
  return {...settings,isOn:settings.isOn && !!model,model:model?.id,voice:model?.voices.some(({id}) => id === settings.voice) ? settings.voice : model?.voices[0].id,models,here:HERE.map(({voices,...model}) => ({...model})),
    services:Object.entries(names).map(([id,name]) => ({id,name,...ready[id],isReady:!!ready[id]}))};
}
/** Fills the bar in two seconds. `cancel` ends it. */
async function download(model) {
  model.loaded = 0;
  while (model.loaded !== undefined && model.loaded < model.megabytes) {
    await new Promise(resolve => setTimeout(resolve,STEP_MS));
    if (model.loaded !== undefined) model.loaded = Math.min(model.megabytes,model.loaded + Math.ceil(model.megabytes / STEPS));
  }
  if (model.loaded !== undefined) model.isReady = true;
  delete model.loaded;
}
/** The options of the words after a command, such as {speed: '1.5'}. */
function readOptions(words) {
  const options = {};
  words.forEach((word, at) => {if (word.startsWith('--')) options[word.slice(2)] = words[at + 1]?.startsWith('--') ? true : words[at + 1] ?? true});
  return options;
}
// One second of a low tone that swells twice, as a WAV file.
function hum() {
  const RATE = 8000,bytes = new Uint8Array(44 + RATE),view = new DataView(bytes.buffer);
  const write = (at, text) => bytes.set([...text].map(sign => sign.charCodeAt()),at);
  write(0,'RIFF');view.setUint32(4,36 + RATE,true);write(8,'WAVEfmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
  view.setUint32(24,RATE,true);view.setUint32(28,RATE,true);view.setUint16(32,1,true);view.setUint16(34,8,true);write(36,'data');view.setUint32(40,RATE,true);
  for (let i = 0; i < RATE; i++) bytes[44 + i] = 128 + 24*Math.sin(i/RATE*2*Math.PI*180)*Math.abs(Math.sin(i/RATE*2*Math.PI));
  return btoa(String.fromCharCode(...bytes));
}

module.exports = async function sampleCommand([,action,id,...words]) {
  if (action === 'speak') return {data:hum(),mimeType:'audio/wav'};
  if (action === 'credit') return {services:CREDIT.filter(({id}) => ready[id])};
  const model = HERE.find(model => model.id === id);
  if (action === 'download') await download(model);
  if (action === 'cancel') delete model.loaded;
  if (action === 'forget') model.isReady = false;
  if (action === 'connect') {
    const {address,model,'speech-model':speechModel,voices} = readOptions(words);
    ready[id] = {address,model,speechModel,voices:voices?.split(',')};
    if (id === 'server') VOICES.server[0] = {id:speechModel,name:speechModel,voices:ready.server.voices ?? []};
  }
  if (action === 'speech') {
    const {on,off,speed,...rest} = readOptions([id,...words].filter(Boolean));
    Object.assign(settings,rest,on && {isOn:true},off && {isOn:false},speed && {speed:Number(speed)});
  }
  return state();
};
