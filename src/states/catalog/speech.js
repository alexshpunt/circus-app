const {hostWith,openPage,FULL} = require('catalog/settings').parts;
const {minutesAgo} = require('world');
const never = () => new Promise(() => {});
const wrong = error => () => ({error});

// Voice messages: who turns them into text. The answers are those of `circus voice`.
const MODELS = [{id:'small',name:'Small model',about:'Russian and English. The fastest here.',megabytes:255,isReady:false},
  {id:'large',name:'Large model',about:'99 languages. Slow without a graphics card.',megabytes:1886,isReady:false}];
const SERVICES = [{id:'openrouter',name:'OpenRouter',about:'One key for the models of many services.',keyPage:'openrouter.ai/keys',isReady:false,
  models:[{id:'gpt',name:'GPT Transcribe',hour:.27},{id:'scribe',name:'Scribe v3',hour:.2},{id:'free',name:'Free model'}]},
  {id:'openai',name:'OpenAI',about:'The key of your account.',keyPage:'platform.openai.com/api-keys',isReady:false,models:[{id:'gpt',name:'GPT Transcribe',hour:.27}]},
  {id:'server',name:'Own server',about:'Your gateway or your model on another computer.',isReady:false}];
const change = (list, more) => list.map(one => ({...one,...more[one.id]}));
const texts = ({used = 'nobody',models = {},services = {}} = {}) => ({used,models:change(MODELS,models),services:change(SERVICES,services)});
const KEYS = {openrouter:{isReady:true,model:'gpt'},server:{isReady:true,model:'whisper-1',address:'http://models.example:4000/v1'}};
const ALL = texts({used:'openrouter',models:{small:{isReady:true}},services:KEYS});
const CREDIT = {services:[{id:'openrouter',text:'$12.40 left.',page:'https://openrouter.ai/settings/credits'},{id:'openai',text:'OpenAI shows the balance only on its website.',page:'https://platform.openai.com/'}]};

// Spoken messages: who speaks for the agents.
const voices = (...names) => names.map(name => ({id:name.toLowerCase(),name}));
const HERE = [{id:'local',name:'Local 3',about:'31 languages. Can put the stress on a wrong syllable.',megabytes:515,isReady:false}];
const TURBO = {id:'turbo',service:'openrouter',name:'Turbo v4',minute:.03,voices:voices('Nikolay','Marina','Sarah','Jessica','George','Liam','Ann','Bob')};
const OWN = {id:'local',service:'here',name:'Local 3',about:'Many languages.',voices:voices('Male 1','Female 1','Female 2')};
const speech = more => ({isOn:false,speed:1,models:[],here:HERE,services:SERVICES.map(({id,name,keyPage}) => ({id,name,keyPage,isReady:false})),...more});
const SPEAKS = speech({isOn:true,model:'turbo',voice:'nikolay',models:[OWN,TURBO],here:[{...HERE[0],isReady:true}],
  services:SERVICES.map(({id,name,keyPage}) => ({id,name,keyPage,isReady:id === 'openrouter'}))});
const JUDGES = [{id:'typesafe',name:'TypeSafe',isReady:false},{id:'openrouter',name:'OpenRouter',isReady:true}];

/** One second of a low tone. */
function sound() {
  const RATE = 8000,bytes = new Uint8Array(44 + RATE * 3).fill(128),view = new DataView(bytes.buffer);
  const put = (at, text) => bytes.set([...text].map(sign => sign.charCodeAt()),at);
  put(0,'RIFF');put(8,'WAVEfmt ');put(36,'data');
  for (const [at,value] of [[4,36 + RATE * 3],[16,16],[24,RATE],[28,RATE],[40,RATE * 3]]) view.setUint32(at,value,true);
  for (const [at,value] of [[20,1],[22,1],[32,1],[34,8]]) view.setUint16(at,value,true);
  return btoa(String.fromCharCode(...bytes));
}
const TONE = sound();
/** The answers of `circus voice`: a value, or a function of the words after the command. */
const hc = (given = {}) => {
  const answers = {show:texts(),speech:speech(),credit:CREDIT,turns:{judge:'agent',chime:true,judges:JUDGES},speak:{data:TONE,mimeType:'audio/wav'},...given};
  return ([name,action,...words]) => {
    if (name !== 'voice') return {error:'Circus Core is too old for this.'};
    const answer = answers[action] ?? answers.show;
    return typeof answer === 'function' ? answer(words) : structuredClone(answer);
  };
};
const page = (section, title) => (name, {start,...given} = {}, open) => ({name:`${title}: ${name}`,world:{start,host:hostWith({runCommand:hc(given)})},async open(stage) {
  await openPage(stage,section);
  await open?.(stage);
}});
const messages = page('Voice messages','Voice messages'),spoken = page('Spoken messages','Spoken messages');
const press = (...places) => async stage => {for (const place of places) await stage.press(place)};
const sees = text => ({see}) => see(['.voice',text]);
const then = (...steps) => async stage => {for (const step of steps) await step(stage)};
const save = press('.voice form .mainbtn');
const key = text => ({type}) => type('.voice form [name=key]',text);
const setUp = id => press(`.voice [data-edit=${id}],.voice [data-setup=${id}]`);
const pick = name => press(`.voice [data-pick=${name}]`);
// The services come after the page.
const whenWords = then(({pause}) => pause(600),press('.voice [data-talk=judge]'),({see}) => see('.pop-row'));
const down = list => list.scrollIntoView({block:'end'});

// The messages of an agent in the chat.
// Some time ago: a new message outside of a conversation is not in the chat.
const said = (name, text, {state,more,...given} = {}, open) => ({name:'Spoken in the chat: ' + name,world:{host:{runCommand:hc({speech:SPEAKS,...given}),keptEntries:{retry:[
  {id:'e1',timestamp:minutesAgo(30),customType:'speech',data:{id:'m1',text}},
  ...state ? [{id:'s1',timestamp:minutesAgo(30),customType:'speech-state',data:{id:'m1',state,...more}}] : []]}}},async open(stage) {
  await stage.see('.spoken');
  await open?.(stage);
}});
/** The settings of one chat, behind the three dots. */
const card = (name, given, open) => ({name:'Voice of one chat: ' + name,world:{host:{runCommand:hc({speech:SPEAKS,show:ALL,...given})}},async open(stage) {
  await stage.press('#chatOptions');
  await stage.see('.chat-voice');
  await open?.(stage);
}});

module.exports = {place:'Speech',states:[
  messages('nothing is set up',undefined,sees('Download a model or set up a service')),
  messages('model of this computer writes them',{show:texts({used:'small',models:{small:{isReady:true}}})},sees('On this computer.')),
  messages('service writes them',{show:ALL},sees('Each new recording goes to')),
  messages('nobody writes them',{show:{...ALL,used:'nobody'}},sees('Voice messages stay without text')),
  messages('Super Whisper is on this computer',{show:ALL,start:{superWhisper:true}},press('.voice [data-do=choose]')),
  messages('Super Whisper writes them',{show:{...ALL,used:'super-whisper'},start:{superWhisper:true}},({see}) => see('.voice [data-source=super-whisper]').then(down)),
  messages('Super Whisper is gone',{show:{...ALL,used:'super-whisper'}},({see}) => see(['.voice [data-source=super-whisper]','not on this computer']).then(down)),
  messages('model downloads',{show:texts({models:{large:{loaded:640}}})},({see}) => see('.voice progress')),
  messages('choice of the one who writes',{show:ALL},press('.voice [data-do=choose]')),
  messages('service asks for the credit',{show:ALL,credit:never},sees('Asking for the credit…')),
  messages('credit did not come',{show:ALL,credit:{error:'The service does not answer.'}},sees('The service does not answer.')),
  messages('model was not downloaded',{download:wrong(FULL)},then(press('.voice [data-download=small]'),sees(FULL))),
  messages('Circus Core is too old',{show:wrong('Circus Core is too old for this.')}),
  messages('form for a key',undefined,setUp('openrouter')),
  messages('form for a key without the key',undefined,then(setUp('openrouter'),save,sees('Paste the key.'))),
  messages('choice of the model in the form',undefined,then(setUp('openrouter'),press('.voice form .settings-pick'))),
  messages('key is checked',{connect:never},then(setUp('openrouter'),key('sk-example'),save,sees('Checking…'))),
  messages('key is wrong',{connect:wrong('OpenRouter does not accept this key.')},then(setUp('openrouter'),key('sk-example'),save,sees('does not accept this key'))),
  messages('form for an own server',undefined,setUp('server')),
  messages('form for an own server with mistakes',undefined,then(setUp('server'),({type}) => type('.voice form [name=address]','models.example'),save,sees('Write the address with http'))),
  messages('form of a service that is set up',{show:ALL},setUp('server')),
  spoken('nothing is set up',undefined,sees('To let them speak')),
  spoken('agents can speak',{speech:SPEAKS},sees('Each spoken text goes to')),
  spoken('agents only write',{speech:{...SPEAKS,isOn:false}},sees('Agents only write.')),
  spoken('voice of this computer',{speech:{...SPEAKS,model:'local',voice:'male 1',speed:1.5}},sees('The sound is made on this computer.')),
  spoken('model downloads',{speech:speech({here:[{...HERE[0],loaded:200}]})},({see}) => see('.voice progress')),
  spoken('choice of the model',{speech:SPEAKS},pick('model')),
  spoken('choice of the voice',{speech:SPEAKS},pick('voice')),
  spoken('choice of the speed',{speech:SPEAKS},pick('speed')),
  spoken('sample comes',{speech:SPEAKS,speak:never},then(press('.voice [data-listen]'),({see}) => see(['.voice [data-listen]','Stop']))),
  spoken('sample did not come',{speech:SPEAKS,speak:{error:'The service has no money left.'}},then(press('.voice [data-listen]'),sees('no money left'))),
  spoken('settings did not come',{speech:{error:'voice.json is not valid JSON.'}},sees('voice.json is not valid JSON.')),
  spoken('form for a key',undefined,setUp('openrouter')),
  spoken('form for an own server',undefined,setUp('server')),
  spoken('form for an own server with mistakes',undefined,then(setUp('server'),save,sees('Name at least one voice.'))),
  spoken('conversation, words go after a pause',{speech:SPEAKS,show:{...ALL,settings:{turns:{judge:'nobody',chime:false}}},turns:{judge:'nobody',chime:false,judges:JUDGES}},async ({see}) => down(await see('.voice [data-talk=chime]'))),
  spoken('choice of when the words go',{speech:SPEAKS},whenWords),
  spoken('choice of the sound when the words go',{speech:SPEAKS},press('.voice [data-talk=chime]')),
  spoken('form for the service that hears the end',{speech:SPEAKS},then(whenWords,press(['.pop-row','TypeSafe']))),
  said('message of the agent','The tests passed.',{},({see}) => see(['.spoken','The tests passed.'])),
  said('player at rest','The tests passed.',{state:'spoken',speech:{...SPEAKS,isOn:false}},({see}) => see('.spoken audio')),
  said('voice is off','The tests passed.',{state:'off',speech:{...SPEAKS,isOn:false},speak:{error:'this computer has no sound of this message'}},({see}) => see(['.spoken button','Listen'])),
  said('it was not spoken','The tests passed.',{state:'failed',more:{reason:'The service has no money left.'},speak:{error:'The service has no money left.'}},({see}) => see(['.spoken-problem','no money left'])),
  said('voice used other words','I fix it in ten minutes.',{speak:{data:TONE,mimeType:'audio/wav',said:'I fix it in a couple of minutes.'}},({see}) => see(['.spoken','The voice used other words'])),
  said('very long message','The orders of the shop are all paid, and the update is ready. '.repeat(12)),
  card('as in the settings'),
  card('speech is off',{speech:{...SPEAKS,isOn:false}},({see}) => see(['.chat-voice','Turn on in Settings…'])),
  card('nobody writes the text',{show:texts()},({see}) => see(['.chat-voice','Set up in Settings…'])),
  card('choice of the voice',undefined,press('.chat-voice [data-pick=voice]')),
  card('search for a voice',undefined,async ({press,type}) => {
    await press('.chat-voice [data-pick=voice]');
    await type('.pop.choice input','mar');
  }),
  card('choice of the one who writes',undefined,press('.chat-voice [data-pick=text]')),
  card('own voice',undefined,async ({press,see}) => {
    await press('.chat-voice [data-pick=voice]');
    await press(['.pop.choice .pop-row','Marina']);
    await see(['.chat-voice','Only this chat']);
  }),
  card('sample did not come',{speak:{error:'The service has no money left.'}},async ({press,hover,see}) => {
    await press('.chat-voice [data-pick=voice]');
    await hover(['.pop.choice .pop-row','Marina']);
    await press(['.pop.choice button','Listen to Marina']);
    await see(['.pop.choice','no money left']);
  })
]};
module.exports.parts = {never,wrong};
