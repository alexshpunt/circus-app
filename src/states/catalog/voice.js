const {tone,giveMicrophone,silencePlayers} = require('sound');
const {said,text,minutesAgo} = require('world');
const RECORDINGS = '/home/ada/recordings/',WORDS = 'Look at the errors of the payment page first.';
const LONG = 'I looked at the payment, the bank and the list of the orders, and then I read the tests from the first to the last one. '.repeat(5).trim();
const ASKS = '| Step | State |\n|---|---|\n| Tests | passed |\n\n```question\nDo I ship it?\n- Ship it | today (recommended)\n- Wait | until Monday\n```';
const NO_CREDIT = 'OpenRouter has no credit left. Add credit on its website or choose another model.';

/** What `circus voice` of Circus Core tells. texts: who writes recordings down. speech: who speaks. */
const voicesOf = names => names.map(name => ({id:name.toLowerCase(),name}));
const TEXTS = {used:'openai',settings:{turns:{judge:'agent',chime:false}},models:[{id:'small',name:'Small model',about:'Many languages.',megabytes:255,isReady:true}],
  services:[{id:'openai',name:'OpenAI',about:'With your key.',keyPage:'example.com',model:'gpt',models:[{id:'gpt',name:'GPT Transcribe',hour:.27}],isReady:true},{id:'server',name:'Own server',about:'Yours.',isReady:false}]};
const SPEECH = {isOn:true,model:'turbo',voice:'nikolay',speed:1,settings:TEXTS.settings,file:'voice.json',here:[{id:'local',name:'Local 3',about:'31 languages.',megabytes:515,isReady:true}],
  models:[{id:'local',service:'here',name:'Local 3',about:'31 languages.',voices:voicesOf(['Male 1','Female 1','Female 2'])},
    {id:'turbo',service:'openrouter',name:'Eleven v4 Turbo',minute:.03,voices:voicesOf(['Nikolay','Marina','Sarah','Jessica','George','Liam','Ann','Bob'])}],
  services:[{id:'openrouter',name:'OpenRouter',keyPage:'example.com',isReady:true},{id:'openai',name:'OpenAI',isReady:false},{id:'server',name:'Own server',isReady:false}]};
const toBase64 = bytes => btoa(Array.from(bytes,byte => String.fromCharCode(byte)).join(''));
const never = () => new Promise(() => {});
/**
 * speak: the answer to a text that should sound, or a promise. written: the same for the text of a recording.
 * keeps: false if this computer has no sound of an earlier time.
 */
const useVoice = ({texts,speech,speak,written,keeps = true} = {}) => ({
  runCommand([name,action,...words]) {
    if (name !== 'voice') return {error:'Circus Core is too old for this.'};
    if (action === 'speak' && !keeps && words.includes('--kept')) return {error:'this computer has no sound of this message'};
    if (action === 'speak') return speak ?? {data:toBase64(tone(20,200)),mimeType:'audio/wav'};
    return structuredClone(action === 'speech' ? {...SPEECH,...speech} : action === 'credit' ? {services:[]} : {...TEXTS,...texts});
  },
  transcribe:() => written ?? {text:WORDS}
});
const NOBODY = {texts:{used:'nobody'},speech:{isOn:false}};
const BY_PROGRAM = {texts:{used:'super-whisper'}};
const recording = (name = 'a.wav') => ({type:'resource_link',uri:'file://' + RECORDINGS + name,name:'Voice message',mimeType:'audio/wav'});
const withRecordings = ({createDisk,SHOP,files}, names = ['a.wav','a (1).wav','b.wav','c.wav']) => {
  const disk = createDisk(SHOP,files);
  for (const name of names) disk.write(RECORDINGS + name,tone(3));
  return {'':disk};
};
const chatFrame = async see => (await see('#input')).ownerDocument.defaultView;
/** The agent hears recordings, and the computer has this microphone. */
async function openMicrophone({host,see}, {hears = true,...microphone} = {}) {
  host.tell('retry',{sessionUpdate:'session_info_update',_meta:{'app.circus/audio':hears}});
  const given = giveMicrophone(await chatFrame(see),microphone);
  await see('#dictate');
  return given;
}
/** The recording has some sound. On a slow computer its first second is over before anybody looks. */
const runs = ({until,find}, place) => until(() => find(place).some(({textContent}) => /[1-9]/.test(textContent)),'the time of the recording');
/** The user records a voice message. last(stage): what comes after it. */
const record = (name, {voice,microphone,about,draft,host,world,last} = {}) => ({name,about,world:kit => ({disks:withRecordings(kit),host:{...useVoice(voice),...host},...world}),async open(stage) {
  await openMicrophone(stage,microphone);
  if (draft) await stage.type('#input',draft);
  await stage.press('#dictate');
  await stage.see('#dictation');
  if (!microphone?.fails && microphone?.opens !== false) await runs(stage,'#dictation .time');
  await last?.(stage);
}});
/** The Windows app records: each start gives the recording or this problem. */
const recordedByApp = (name, problem, words) => record(name,{microphone:{opens:false},world:{start:{recordings:true},
  services:{recordings:({op}) => op === 'start' ? problem ? {problem} : {name:'20270102-070000-000'} : op === 'stop' ? {problem:null} : null}},
  last:stage => words ? stage.see(['#dictation',words]) : runs(stage,'#dictation .time')});
/** The list over the microphone. kept: the recordings, or a reason why there are none. last(stage, frame): what comes after it. */
const keptRecordings = (name, {kept = KEPT,about,voice,hears = true,last} = {}) => ({name,about,world:{start:{recordings:true},host:useVoice(voice),
  services:{recordings:({op}) => {
    if (op === 'list' && typeof kept === 'string') throw new Error(kept);
    return op === 'list' ? kept() : null;
  }}},async open(stage) {
  const frame = await chatFrame(stage.see),fetched = frame.fetch;
  frame.fetch = address => String(address).includes('/recordings/') ? Promise.resolve(new frame.Response(new Blob([tone(1)],{type:'audio/wav'}))) : fetched.call(frame,address);
  await openMicrophone(stage,{hears});
  await stage.pressRight('#dictate');
  await stage.see('.recording-list');
  await last?.(stage,frame);
}});
const ago = minutes => Date.now() - minutes * 60000;
const KEPT = () => [{name:'20270102-070000-000',time:ago(3),seconds:9.4,about:null},{name:'20270102-063000-000',time:ago(30),seconds:75,about:{sent:true,text:LONG}},
  {name:'20270101-120000-000',time:ago(1200),seconds:2,about:{text:WORDS}}];
const inRow = act => `.recording-row [data-act=${act}]`;
const send = then => async stage => {
  await stage.press('#sendTake');
  await then?.(stage);
};
/** A sent voice message with this text below its player. */
const sent = (name, transcript, more = {}) => ({name,world:kit => ({disks:withRecordings(kit,more.files),talks:{retry:[{...said(5,true,''),content:[recording()]},said(4,false,'I look at it.')]},
  host:{...useVoice(more.voice),...(transcript && {keptTranscripts:{retry:{a:{recording:RECORDINGS + 'a.wav',...transcript}}}})}}),open:({see}) => see(more.see ?? '#chat .transcript')});

/** The agent spoke these messages with `circus voice say` some time ago. */
const spoken = (name, list, {voice,about,last} = {}) => ({name,about,world:{host:{...useVoice(voice),keptEntries:{retry:list.flatMap(([words,state], index) => [
  {id:'e' + index,timestamp:minutesAgo(30),customType:'speech',data:{id:'m' + index,text:words}},
  ...(state ? [{id:'s' + index,timestamp:minutesAgo(30),customType:'speech-state',data:{id:'m' + index,...state}}] : [])])}}},async open(stage) {
  await stage.see(['#chat .spoken',list[0][0]]);
  await last?.(stage);
}});
const say = ({host}, ...list) => {for (const [index,words] of list.entries()) host.addEntry('retry','speech',{id:'n' + index,text:words})};
/** A conversation by voice. */
const talk = (name, {microphone,voice,about,last,world} = {}) => ({name,about,world:kit => ({disks:withRecordings(kit),host:useVoice(voice),...world}),async open(stage) {
  silencePlayers(window);
  silencePlayers(await chatFrame(stage.see));
  const given = await openMicrophone(stage,{isSpeaking:false,...microphone});
  await stage.press(['button','Voice conversation']);
  await last?.(stage,given);
}});
/** The agent speaks these messages now, in a conversation. */
const speaks = (name, list, {voice,about,last} = {}) => talk(name,{voice,about,last:async stage => {
  await stage.see(['#call','Listening']);
  say(stage,...list);
  await stage.see(['#chat .spoken',list[0]]);
  await last?.(stage);
}});
/** The user selected words of the answer and comments them by voice. */
const comment = (name, {voice,microphone,last} = {}) => ({name,world:kit => ({disks:withRecordings(kit),host:useVoice(voice)}),async open(stage) {
  await openMicrophone(stage,microphone);
  await stage.select('#chat .reply','Store the result of the payment');
  await stage.press('.feedback-popup [data-act=voice]');
  if (!microphone?.fails) await runs(stage,'.feedback-popup .time');
  await last?.(stage);
}});
/** The user answers a question of the agent by voice, in the field of the question. */
const answer = (name, {microphone,last} = {}) => ({name,world:kit => ({disks:withRecordings(kit),talks:{retry:[said(5,true,'Is it ready?'),said(4,false,ASKS)]},host:useVoice()}),async open(stage) {
  await openMicrophone(stage,microphone);
  await stage.press('.answer-field [title="Record a voice message"]');
  if (!microphone?.fails) await runs(stage,'.answer-field .time');
  await last?.(stage);
}});
/** The card under the three dots of the chat. by, voice: the own choice of this chat. */
const card = (name, {voice,by,last,about} = {}) => ({name,about,stored:by && {'circus.transcribed-by':{retry:by}},world:{host:useVoice(voice)},async open(stage) {
  await stage.press(['button','Settings of this chat']);
  await stage.see(['.chat-options','Transcribed by']);
  await last?.(stage);
}});
/** Nobody wants to hear the states. */
const silenceAll = view => {
  silencePlayers(view);
  for (const frame of Array.from(view)) silenceAll(frame);
};
/** The user wants to hear the last answer. last(stage): what comes after the press. */
const reads = (name, {voice,host,answer,about,last} = {}) => ({name,about,
  world:{host:{...useVoice({keeps:false,...voice}),...host},...answer && {talks:{retry:[said(5,true,'What now?'),said(4,false,answer)]}}},async open(stage) {
  // The button comes with the window that plays. Before it there is nothing to silence.
  await stage.see(['#chat .acts button','Read aloud']);
  silenceAll(window);
  await stage.press(['#chat .acts button','Read aloud']);
  await last?.(stage);
}});
/** The sound is there as a whole, so the player knows how long it is. */
const whole = ({see}) => see('.player .slider:enabled');
const agentSays = (messageId, words) => ({sessionUpdate:'agent_message',messageId,content:text(words)});
const ran = toolCallId => ({sessionUpdate:'tool_call_update',toolCallId,name:'bash',kind:'execute',status:'completed',rawInput:{command:'npm test'},content:[{type:'content',content:{type:'text',text:'ok'}}]});
const state = name => ({sessionUpdate:'state_update',state:name});
const pressField = name => ({press}) => press(['.chat-options button',name]);

module.exports = {place:'Voice',states:[
  record('Voice message is recorded'),
  record('Voice message is recorded over a draft',{draft:'Keep this text, it goes later.'}),
  record('Nobody speaks into the microphone',{microphone:{isSpeaking:false}}),
  record('Microphone opens slowly',{microphone:{opens:false}}),
  record('There is no microphone',{microphone:{fails:'NotFoundError'},last:({see}) => see(['#dictation','There is no microphone'])}),
  record('Windows does not let Circus record',{microphone:{fails:'NotAllowedError'},last:({see}) => see(['#dictation','privacy settings'])}),
  record('Another program has the microphone',{microphone:{fails:'NotReadableError'},about:'The reason comes from the browser.',last:({see}) => see(['#dictation','Could not start audio source'])}),
  recordedByApp('The Windows app records'),
  recordedByApp('Windows has no microphone',{reason:'absent'},'There is no microphone.'),
  recordedByApp('The privacy settings of Windows stop the recorder',{reason:'denied'},'privacy settings'),
  recordedByApp('Microphone of Windows gives no sound',{reason:'silent'},'The microphone gives no sound.'),
  recordedByApp('The disk is full during a recording',{reason:'disk',message:'There is not enough space on the disk.'},'not enough space'),
  recordedByApp('The microphone of Windows did not open',{reason:'other',message:'The device is in use.'},'The device is in use.'),
  keptRecordings('Last recordings over the microphone'),
  keptRecordings('Last recordings while nobody writes them down',{voice:NOBODY}),
  keptRecordings('No recordings of the last day',{kept:() => []}),
  keptRecordings('Last recordings did not open',{kept:'The folder is not there'}),
  keptRecordings('A recording of the list plays',{async last({press,see},frame) {
    frame.HTMLMediaElement.prototype.play = async () => {};
    await press(inRow('listen'));
    await see('.recording-row [title=Pause]');
  }}),
  keptRecordings('A recording of the list is deleted with the keys',{async last({key,until,find}) {
    for (const name of ['ArrowDown','ArrowRight','Shift','Delete']) await key(name);
    await until(() => find('.recording-row').length === 2,'the list without the recording');
  }}),
  keptRecordings('A recording of the list is gone',{async last({press,see},frame) {
    frame.fetch = async () => new frame.Response('',{status:404});
    await press(inRow('listen'));
    await see(['.recording-row','The recording is gone']);
  }}),
  keptRecordings('A recording of the list becomes text',{voice:{written:never()},async last({press,see}) {
    await press(inRow('insert'));
    await see(['#dictation','Transcribing']);
  }}),
  keptRecordings('A recording of the list is sent again',{hears:false,async last({press,see}) {
    await press(inRow('send'));
    await see(['#chat .transcript',WORDS]);
  }}),
  record('Microphone gave no sound',{microphone:{isEmpty:true},last:send(({see}) => see(['#dictation','gave no sound']))}),
  record('Recording becomes text',{about:'The agent does not hear, so it gets the text.',voice:{written:never()},microphone:{hears:false},last:send(({see}) => see(['#dictation','Transcribing']))}),
  record('Super Whisper did not make the text',{microphone:{hears:false},voice:BY_PROGRAM,world:{start:{superWhisper:true},services:{superWhisper() {throw new Error('Super Whisper did not answer in time.')}}},
    last:send(({see}) => see(['#dictation','did not answer in time']))}),
  record('Super Whisper is not on this computer',{microphone:{hears:false},voice:BY_PROGRAM,last:send(({see}) => see(['#dictation','is not on this computer']))}),
  record('Recording has no words',{voice:{written:{text:''}},microphone:{hears:false},last:send(({see}) => see(['#dictation','No words in this recording.']))}),
  record('Recording did not become text',{voice:{written:{error:NO_CREDIT}},microphone:{hears:false},last:send(({see}) => see(['#dictation','no credit left']))}),
  record('Recording did not reach the agent',{host:{fails:'The agent is gone'},last:send(({see}) => see(['#dictation','The agent is gone']))}),
  record('Voice message is sent and becomes text',{voice:{written:never()},last:send(({see}) => see(['#chat .transcript','Transcribing']))}),
  record('Voice message is sent as its text',{microphone:{hears:false},last:send(({see}) => see(['#chat .transcript',WORDS]))}),
  {name:'Voice message begins a new chat',world:({agents}) => ({selected:'new',agents:agents().map(agent => ({...agent,audio:true})),host:useVoice()}),async open({press,see,until,find}) {
    giveMicrophone(await chatFrame(see));
    await press('#dictate');
    await runs({until,find},'#dictation .time');
  }},
  {name:'Nobody writes recordings down',about:'The agent does not hear either, so the message field has no microphone.',world:{host:useVoice(NOBODY)},open:({see}) => see('#input')},

  sent('Voice message with its text',{state:'done',text:WORDS}),
  sent('Voice message with a long text',{state:'done',text:LONG}),
  sent('Text of a voice message failed',{state:'failed',error:NO_CREDIT}),
  sent('Text of a voice message did not finish',{state:'working'}),
  sent('Voice message without words',{state:'empty'}),
  sent('Recording of a voice message is gone',{state:'done',text:WORDS},{files:[]}),
  {...sent('Nobody can write the text of a voice message',{state:'failed',error:NO_CREDIT},{voice:NOBODY}),async open({press,see}) {
    await press('#chat [data-transcribe]');
    await see(['#chat .transcript','Choose who turns your words into text']);
  }},
  {name:'Thought in several recordings',about:'The user made short pauses in a conversation. The recordings show as one message.',world:kit => ({disks:withRecordings(kit),
    talks:{retry:[...['a.wav','b.wav','c.wav'].map(name => ({...said(5,true,''),content:[...text('<voice-conversation answer-with="circus voice say" piece="the user may still speak"/>'),recording(name)]})),said(4,false,'I look at it.')]},
    host:{...useVoice(),keptTranscripts:{retry:{a:{recording:RECORDINGS + 'a.wav',state:'done',text:'Look at the errors'},b:{recording:RECORDINGS + 'b.wav',state:'done',text:'of the payment page,'},c:{recording:RECORDINGS + 'c.wav',state:'done',text:'and then at the bank.'}}}}}),
    open:({see}) => see(['#chat .transcript','and then at the bank.'])},
  {name:'Thought with a mark between the recordings',about:'The user pointed at a text while he spoke.',world:kit => {
    const piece = '<voice-conversation answer-with="circus voice say" piece="the user may still speak"/>';
    return {disks:withRecordings(kit),talks:{retry:[{...said(5,true,''),content:[...text(piece),recording('a.wav')]},said(5,true,piece + '\n\n> Store the result of the payment\n\nThis one'),{...said(5,true,''),content:[...text(piece),recording('b.wav')]},said(4,false,'I look at it.')]},
      host:{...useVoice(),keptTranscripts:{retry:{a:{recording:RECORDINGS + 'a.wav',state:'done',text:'Why do we need'},b:{recording:RECORDINGS + 'b.wav',state:'failed',error:NO_CREDIT}}}}};
  },open:({see}) => see(['#chat .bubble','Why do we need'])},

  comment('Comment by voice is recorded'),
  comment('Comment by voice waits in the comment',{last:async ({press,see}) => {
    await press('.feedback-popup [data-act=voice]');
    await see('.feedback-popup .attachment-shelf .thumbnail');
  }}),
  comment('Comment by voice becomes text',{voice:{written:never()},microphone:{hears:false},last:async ({key,see}) => {
    await key('Control+Enter');
    await see(['.feedback-popup','Transcribing']);
  }}),
  comment('Comment by voice failed',{voice:{written:{error:NO_CREDIT}},microphone:{hears:false},last:async ({key,see}) => {
    await key('Control+Enter');
    await see(['.feedback-popup','no credit left']);
  }}),
  comment('Comment by voice without a microphone',{microphone:{fails:'NotFoundError'},last:({see}) => see(['.feedback-popup','There is no microphone'])}),

  answer('Answer by voice is recorded'),
  answer('Answer by voice waits in the answer',{last:async ({press,see}) => {
    await press('.answer-field [data-voice=keep]');
    await see('.ask .attachment-shelf .thumbnail');
  }}),
  answer('Answer by voice without a microphone',{microphone:{fails:'NotFoundError'},last:({see}) => see(['.answer-field','There is no microphone'])}),

  talk('Conversation starts',{microphone:{opens:false},last:({see}) => see(['#call','Starting'])}),
  talk('Conversation: Circus listens',{last:({see}) => see(['#call','Listening'])}),
  talk('Conversation: the user speaks',{last:async ({see,until,find}, microphone) => {
    await see(['#call','Listening']);
    microphone.speak(true);
    await until(() => Number(find('#call')[0].style.getPropertyValue('--voice')) > .3,'a loud voice');
  }}),
  talk('Conversation: the agent works',{last:async ({see,work}) => {
    await see(['#call','Listening']);
    work('retry');
    await see(['#call','Working']);
  }}),
  talk('Conversation: the agent speaks',{last:async stage => {
    await stage.see(['#call','Listening']);
    say(stage,'The tests passed. Shall I look at the bank too?');
    await stage.see(['#call','Speaking']);
  }}),
  talk('Conversation: the microphone is gone',{last:async ({see}, microphone) => {
    await see(['#call','Listening']);
    microphone.unplug();
    await see(['#dictation','The microphone is gone.']);
  }}),
  talk('Conversation: the user points at a text',{last:async ({see,select,press}) => {
    await see(['#call','Listening']);
    await select('#chat .reply','Use the same order ID');
    await press(['.feedback-popup button','Point at this']);
    await see(['#chat .bubble','👆']);
  }}),
  talk('Conversation without a microphone',{microphone:{fails:'NotFoundError'},last:({see}) => see(['#dictation','There is no microphone'])}),

  speaks('Agent speaks',['The tests passed. I look at the bank now.'],{about:'The chat in the list shows it too.',last:({see}) => see(['button','Stop speaking'])}),
  speaks('Second message waits for the first',['The tests passed.','The bank answers late.'],{last:({see}) => see(['#chat .spoken','The bank answers late.'])}),
  speaks('Voice of a message is not ready yet',['The tests passed. I look at the bank now.'],{voice:{speak:never()},last:({pause}) => pause(600)}),
  speaks('Message was not spoken',['The tests passed.'],{voice:{speak:{error:NO_CREDIT}},last:({see}) => see(['#chat .spoken','no credit left'])}),
  reads('Answer is read aloud',{voice:{speak:never()},about:'The chat in the list shows it too.',last:({see}) => see(['#chat .acts button','Stop reading'])}),
  reads('Answer is not read aloud',{voice:{speak:{error:NO_CREDIT}},last:({see}) => see(['#toast','The message was not read: OpenRouter has no credit left'])}),
  reads('Answer with a table and a question is read aloud',{answer:ASKS,voice:{speak:never()},last:({see}) => see(['#chat .acts button','Stop reading'])}),
  reads('Answer without words is not read aloud',{answer:'```js\npay(order)\n```',last:({see}) => see(['#toast','This message has no words to read aloud'])}),
  reads('Answer is not read, the voice settings are broken',{host:{runCommand:() => ({error:'voice.json is not readable'})},last:({see}) => see(['#toast','The message was not read: voice.json is not readable'])}),
  reads('Read aloud without a voice opens the settings',{voice:{speech:{isOn:false,models:[]}},last:({see}) => see(['.voice','Spoken messages'])}),
  reads('Player of an answer that is read aloud',{last:whole}),
  reads('Player is paused',{last:async stage => {
    await whole(stage);
    await stage.press(['.player button','Pause']);
    await stage.see(['.player button','Play']);
  }}),
  reads('Speed of the player',{last:async stage => {
    await whole(stage);
    await stage.press(['.player button','Speed']);
    await stage.see(['.pop.show .pop-row','1.5×']);
  }}),
  reads('Player is faster',{last:async stage => {
    await whole(stage);
    await stage.press(['.player button','Speed']);
    await stage.press(['.pop.show .pop-row','1.5×']);
    await stage.see(['.player button','1.5×']);
  }}),
  reads('Player is silent',{last:async stage => {
    await whole(stage);
    await stage.press(['.player button','Mute']);
    await stage.see(['.player button','Unmute']);
  }}),
  reads('Player is at the start again',{last:async stage => {
    await whole(stage);
    await stage.press(['.player button','Forward 5 seconds. Shift: 15 seconds']);
    await stage.press(['.player button','Stop and go to the start']);
    await stage.see(['.player button','Play']);
  }}),
  reads('Player leads back to the answer',{last:async stage => {
    await whole(stage);
    await stage.press(['.player button','Show in the chat']);
    await stage.see('.player:not([hidden])');
  }}),
  reads('Player below the search of the chat',{last:async stage => {
    await whole(stage);
    await stage.press(['button','Find in this chat']);
    await stage.see('#chatFind .find-field');
  }}),
  reads('Answer that was read aloud before',{about:'The computer has its sound, so it plays at once and costs nothing.',last:async stage => {
    await whole(stage);
    await stage.press(['.player button','Stop and close']);
    await stage.see(['#chat .acts button','Listen again']);
  }}),
  reads('Player is closed at the end of the chat',{answer:'The order has one number on every retry.\n\n'.repeat(40),last:async stage => {
    const [chat] = stage.find('#chat'),isAtEnd = () => chat.scrollHeight - chat.scrollTop - chat.clientHeight < 2;
    await whole(stage);
    await stage.until(isAtEnd,'the end of the chat below the player');
    await stage.press(['.player button','Stop and close']);
    await stage.gone('.player:not([hidden])');
    await stage.pause(300);
    if (!isAtEnd()) throw new Error('The chat moved away from its end');
    if (stage.find('.jump.show').length) throw new Error('The chat offers the way to its end');
  }}),
  {name:'Buttons over a selected text',async open({select,see}) {
    await select('#chat .reply','Store the result of the payment');
    await see(['.feedback-popup button','Read aloud']);
  },world:{host:useVoice()}},
  {name:'Selected text is read aloud',world:{host:useVoice({keeps:false,speak:never()})},async open({select,press,see}) {
    await select('#chat .reply','Store the result of the payment');
    await press(['.feedback-popup button','Read aloud']);
    await see(['.player','Store the result of the payment']);
  }},
  {name:'Answer with a late addition is read aloud',about:'The agent reported, something woke it, and it added a line. What it said before its report is left out.',
    world:{host:useVoice({keeps:false,speak:never()})},async open({host,find,press,see}) {
      for (const update of [{sessionUpdate:'user_message',messageId:'w1',content:text('Check the shop.')},state('running'),agentSays('w2','I start with the tests.'),ran('w3'),
        agentSays('w4','The tests passed.'),state('idle'),{sessionUpdate:'user_message',messageId:'w5',content:text('<circus>The helper finished its turn.</circus>')},state('running'),ran('w6'),
        agentSays('w7','The helper found nothing else.'),state('idle')]) host.tell('retry',update);
      await see(['#chat .reply','The helper found nothing else.']);
      await press(find('#chat .acts button[title="Read aloud"]').at(-1));
      await see(['.player','The tests passed. The helper found nothing else.']);
    }},
  {name:'Player leads to the answer and not to the start of the turn',about:'What the agent said between its steps stands above the answer.',
    world:{host:useVoice({keeps:false,speak:never()})},async open({host,find,press,until,pause}) {
      for (const update of [{sessionUpdate:'user_message',messageId:'w1',content:text('Check the shop.')},state('running'),agentSays('w2','I start with the tests.'),ran('w3'),
        agentSays('w4','The tests passed.' + '\n\nThe order has one number on every retry.'.repeat(30)),state('idle')]) {
        host.tell('retry',update);
        // The order of texts and steps comes from their times.
        await pause(30);
      }
      // The first one belongs to the answer before.
      await press(await until(() => find('#chat .acts button[title="Read aloud"]')[1],'the button of the new answer'));
      await press(['.player button','Show in the chat']);
      const shown = find('#chat .response').filter(one => one.getAnimations().length);
      if (shown.length !== 1 || !shown[0].textContent.startsWith('The tests passed.')) throw new Error(`The player leads to another text: ${shown.map(one => one.textContent)}`);
      if (shown[0].getBoundingClientRect().top < find('.player')[0].getBoundingClientRect().bottom) throw new Error('The player covers the start of the answer');
    }},
  spoken('Agent speaks, but speech is off',[['The tests passed.',{state:'off'}]],{voice:NOBODY}),
  spoken('Old spoken messages',[['The tests passed.',{state:'speaking'}],[LONG,{state:'speaking'}],['I need your answer.',{state:'waits'}]]),
  spoken('Voice used other words',[['I fix it in ten minutes.',{state:'speaking',said:'I fix it in a couple of minutes.'}]]),
  spoken('Old message was not spoken',[['The tests passed.',{state:'failed',reason:NO_CREDIT}],['I need your answer.',{state:'failed'}]]),
  spoken('Sound of an old message is gone',[['The tests passed.',{state:'speaking'}]],{voice:{speak:{error:'this computer has no sound of this message'}},last:({see}) => see(['#chat .spoken button','Listen'])}),

  card('Chat follows the voice of the settings',{last:({see}) => see(['.chat-options','Nikolay'])}),
  card('Chat has its own transcriber',{by:{source:'small'},last:({see}) => see(['.chat-options','Small model'])}),
  {...card('Super Whisper writes only in this chat',{by:{source:'super-whisper'},last:pressField('Transcribed by')}),world:{start:{superWhisper:true},host:useVoice()}},
  card('Transcriber of the chat is gone',{by:{source:'tiny'},last:({see}) => see(['.chat-options','not set up any more'])}),
  card('Chat stays without text of recordings',{by:{source:'nobody'},last:({see}) => see(['.chat-options','Nobody'])}),
  card('Nobody speaks and nobody writes yet',{voice:{texts:{used:'nobody',models:[],services:[]},speech:{isOn:false,models:[],here:[],services:[]}},last:({see}) => see(['.chat-options','Turn on in Settings'])}),
  card('Choice of the voice',{last:pressField('Voice')}),
  card('Voice of the choice does not sound',{voice:{speak:{error:NO_CREDIT}},last:async ({press,hover,see}) => {
    await press(['.chat-options button','Voice']);
    await hover(['.pop.show .pop-row','Marina']);
    await press(['.pop.show button','Listen to Marina']);
    await see(['.pop.show .foot','no credit left']);
  }}),
  card('Choice of the transcriber',{last:pressField('Transcribed by')}),
  card('Choice of no transcriber',{last:async ({press,hover,see}) => {
    await press(['.chat-options button','Transcribed by']);
    await hover(['.pop.show .pop-row','Nobody']);
    await see(['.pop.show .foot','stay without text']);
  }}),
  {name:'Voice in an old Circus Core',about:'Circus Core does not know the commands of the voice.',world:{host:{runCommand:() => ({error:'Circus Core is too old for this.'})}},async open({press,see}) {
    await press(['button','Settings of this chat']);
    await see(['.chat-options','Voice']);
  }}
]};
module.exports.parts = {useVoice,openMicrophone,runs,NO_CREDIT,WORDS};
