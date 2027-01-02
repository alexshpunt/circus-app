// A conversation without buttons: a pause or a judge sends what the user said, the agent answers aloud, and nobody
// interrupts the other. In the first conversation Chromium plays a recorded microphone, and in the others the check speaks into one.
// Circus Core is a fake.
const assert = require('node:assert/strict');
const {writeFileSync,mkdtempSync,rmSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const {reload} = require('./lib/native.cjs');
const watchVoiceAnswers = require('./lib/voice-answers.cjs');
const readTalk = require('./lib/talk-lines.cjs');
const giveVoice = require('./lib/user-voice.cjs');
const {wav,phrase,silence,breath,microphone} = require('./lib/wav.cjs');
const FOLDER = '/home/ada/shop',DRAFT = 'Keep me',MARK = '<voice-conversation answer-with="circus voice say"/>';
const PIECE = '<voice-conversation answer-with="circus voice say" piece="the user may still speak"/>';
const SPOKEN_SECONDS = 40;

(async () => {
  const folder = mkdtempSync(join(tmpdir(),'conversation-')),sound = join(folder,'microphone.wav');
  // The user breathes, speaks at 5 s, and speaks again 5 s later, while the agent speaks.
  writeFileSync(sound,microphone(silence(1),breath(.6),silence(.6),breath(.6),silence(2.2),phrase(),silence(5),phrase(),silence(120)));
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream',
    `--use-file-for-fake-audio-capture=${sound}%noloop`]});
  const page = await (await browser.newContext({viewport:{width:1200,height:800},permissions:['microphone','clipboard-read','clipboard-write']})).newPage(),errors = [];
  page.setDefaultTimeout(12_000);
  page.on('pageerror',error => {errors.push(error.message);console.error(error.stack)});
  const core = {isOn:false,used:'nobody',judge:{judge:'nobody'},words:[],judged:[],transcribed:0,by:[]};
  page.on('console',message => message.type() === 'error' && errors.push(message.text()));
  // The page makes the signal itself, so the check counts its tones.
  await page.addInitScript(() => {
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...given) {
      top.tones = (top.tones ?? 0) + 1;
      return start.apply(this,given);
    };
  });
  // The Windows app keeps what the user said as files.
  await page.addInitScript(() => {
    let count = 0;
    window.kept = new Map();
    window.toHost = ({type,id,op,name,about}) => {
      if (type !== 'recordings') return;
      if (op === 'keep') kept.set(name = 'said-' + ++count,about);
      if (op === 'note' && kept.has(name)) Object.assign(kept.get(name),about);
      if (op === 'drop') kept.delete(name);
      fromApp({type,id,result:op === 'list' ? [] : {name}});
    };
  });
  await page.exposeFunction('runCommand',([name,action,,words]) => {
    if (name !== 'voice') return {error:'Circus Core is too old for this.'};
    if (action === 'speak') return {data:wav(SPOKEN_SECONDS).toString('base64'),mimeType:'audio/wav'};
    if (action === 'finished') {
      core.judged.push(words);
      return {isFinished:words.endsWith('errors')};
    }
    if (action === 'speech') return {isOn:core.isOn,speed:1,chats:'open',model:'m',voice:'v',here:[],services:[],models:[{id:'m',service:'openai',name:'Model',voices:[{id:'v',name:'Voice'}]}]};
    return {used:core.used,settings:{turns:core.judge},models:[],services:[{id:'openai',name:'OpenAI',models:[{id:'t',name:'T'}],isReady:true,model:'t'}]};
  });
  await page.exposeFunction('transcribe',(data, by) => {
    core.transcribed++;
    core.by.push(by ?? 'settings');
    return core.words.shift() ?? {text:''};
  });
  const shot = async name => {if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/conversation-${name}.png`})};
  const talk = [{from_user:true,text:'Hello'},{from_user:false,text:'Hi'}];
  const disk = createDisk(FOLDER,{});
  // The host keeps each recording there.
  disk.write('/home/ada/recordings/a (1).wav',wav(2));
  const answered = await watchVoiceAnswers(page);
  await openWithDisks(page,{disks:{'':disk},start:{recordings:true},talks:{talk}});
  await openChat(page,{title:'Talk',session:'talk',folder:FOLDER});
  await (await page.context().newCDPSession(page)).send('Runtime.evaluate',{expression:'0',userGesture:true});
  const app = appOf(page),at = (selector, options) => app.locator(selector,options),row = at('#call'),start = at('#send[data-action=wave]');
  const state = name => row.locator('.note').getByText(name,{exact:true}).waitFor({state:'attached'});
  const settings = async change => {
    await answered();
    Object.assign(core,change);
    // The settings are read again when the user comes back to the window.
    for (const frame of page.frames()) await frame.evaluate(() => window.dispatchEvent(new Event('focus'))).catch(() => {});
    await answered();
  };
  const hears = audio => page.evaluate(audio => tell('talk',{sessionUpdate:'session_info_update',_meta:{'app.circus/audio':audio}}),audio);
  // An agent that still works at the end of a conversation gets a message about it, so the page must know first that it rests.
  const rests = async () => {
    await page.evaluate(() => tell('talk',{sessionUpdate:'state_update',state:'idle',stopReason:'end_turn'}));
    await page.waitForTimeout(400);
  };
  const talked = async () => (await page.evaluate(() => messages.map(({message}) => message?.message).filter(message => message?.method === 'session/prompt').map(({params}) => params.prompt))).map(readTalk);
  const prompts = async () => (await talked()).map(({prompt}) => prompt);
  const linesFrom = async first => (await talked()).slice(first).map(({lines}) => lines.join());
  const became = async (what, test, limit = 12_000) => {
    for (const end = Date.now() + limit; Date.now() < end;) {
      if (await test()) return;
      await page.waitForTimeout(50);
    }
    assert.fail(what);
  };
  // Each file with whether the agent got it.
  const keptAre = (what, ...sent) => became(what,async () => String(await page.evaluate(() => [...kept.values()].map(({inTalk,sent}) => inTalk && !!sent))) === String(sent));
  let count = 0;
  const say = text => page.evaluate(([id,text]) => window.addEntry('talk','speech',{id,text}),['m' + ++count,text]);
  const plays = text => at('.spoken').filter({hasText:text}).locator('audio').evaluateAll(players => players.some(player => !player.paused));

  // A conversation needs both directions.
  await at('#chat').getByText('Hi',{exact:true}).waitFor();
  await hears(true);
  await at('#dictate').waitFor();
  assert.equal(await start.count(),0,'a conversation can start while nobody can speak');
  await settings({isOn:true});
  await start.waitFor();
  assert.equal(await start.getAttribute('title'),'Voice conversation');

  // Breath sends nothing. A pause after speech sends one message, without a press.
  await start.click();
  const began = Date.now();
  await state('Listening');
  await page.waitForTimeout(3000);
  assert.deepEqual(await prompts(),[],'breath sent a message');
  await shot('listening');
  await became('a pause did not send the message',async () => (await prompts()).length === 1);
  assert.ok(Date.now() - began > 7000,'the message went before the pause');
  const [[mark,recording,...more]] = await prompts();
  assert.deepEqual([mark,recording.type,recording.mimeType,more],[{type:'text',text:MARK},'audio','audio/wav',[]]);
  const seconds = (Buffer.from(recording.data,'base64').length - 44) / 32000;
  assert.ok(seconds > 2.2 && seconds < 3.2,'the recording has ' + seconds + ' s');
  await became('no sound tells that the message went',() => page.evaluate(() => window.tones === 2));
  await at('#chat .bubble audio').waitFor();
  assert.equal(await at('#chat').getByText('voice-conversation').count(),0,'the user sees the line for the agent');

  // The agent answers aloud, and the row shows it. It speaks on while the user speaks and after the message.
  await say('The first answer.');
  await say('An old thought.');
  await became('the agent does not speak',() => plays('The first answer.'));
  await state('Speaking');
  await shot('speaking');
  await state('Listening');
  assert.equal(await plays('The first answer.'),true,'the user interrupted the agent');
  await shot('both');
  await became('the second message did not go',async () => (await prompts()).length === 2);
  await page.waitForTimeout(1200);
  assert.equal(await plays('The first answer.'),true,'the message interrupted the agent');

  // The agent reads how to talk once. The user does not see it.
  assert.deepEqual(await linesFrom(0),['rules','']);

  // The end of the conversation stops the voice.
  await rests();
  await page.keyboard.press('Escape');
  await row.waitFor({state:'hidden'});
  await became('the agent speaks after the end',async () => !await plays('The first answer.') && !await plays('An old thought.'));
  await start.waitFor().catch(async error => {await shot('failed');console.error(JSON.stringify((await talked()).slice(1)).slice(-900));throw error});

  let speak = await giveVoice(app);
  const listens = async () => {
    await start.click();
    await state('Listening');
  };
  // An agent that does not hear gets the words. A sound without words is no message, and the agent speaks on after it.
  await hears(false);
  // The button goes, because nobody writes the words down yet, and it comes back with the settings.
  await start.waitFor({state:'detached'});
  await settings({used:'openai',words:[{text:''},{text:'Look at the errors'}]});
  await listens();
  await say('A long story.');
  await became('the agent does not speak in the second conversation',() => plays('A long story.'));
  await speak();
  await became('nobody read the sound',() => core.transcribed === 1);
  assert.equal(await plays('A long story.'),true,'a sound interrupted the agent');
  assert.equal((await prompts()).length,2,'a sound without words went to the agent');
  await speak();
  await became('the words did not go',async () => (await prompts()).length === 3);
  assert.deepEqual((await prompts())[2],[{type:'text',text:MARK + '\n\nLook at the errors'}]);
  await keptAre('a message has no file, or the sound without words left one',true,true,true);
  await rests();
  await row.locator('#endCall').click();
  await row.waitFor({state:'hidden'});
  assert.equal(await at('#chat').getByText('voice-conversation').count(),0,'the user sees the line for the agent');
  await at('#chat .bubble audio').nth(2).waitFor();
  assert.equal(await at('#chat .bubble audio').count(),3);
  assert.deepEqual(await linesFrom(2),['rules']);

  // What did not arrive stays in the row of the recording, with the reason, and Try again sends it.
  await settings({words:[{error:'The service is away'},{text:'Again'}]});
  await listens();
  await speak();
  await at('#dictation').getByText('The service is away').waitFor();
  assert.equal(await row.isVisible(),false);
  await keptAre('what did not arrive is not in the last recordings',true,true,true,false);
  await shot('failed');
  await page.keyboard.press('Enter');
  await became('Try again did not send the words',async () => (await prompts()).length === 4);
  assert.equal((await prompts())[3][0].text,MARK + '\n\nAgain');
  await rests();

  // The pieces for a judge go to the transcriber of this chat too.
  const transcribedBy = async name => {
    await at('#chatOptions').click();
    await at('.chat-options').getByRole('button',{name:'Transcribed by',exact:true}).click();
    await at('.pop.choice.show .pop-list .name').getByText(name,{exact:true}).click();
    await page.keyboard.press('Escape');
    await at('.chat-options').waitFor({state:'hidden'});
  };
  assert.deepEqual([...new Set(core.by)],['settings']);
  await transcribedBy('T');
  core.by = [];

  // With a judge a pause for thought sends nothing. The complete thought goes in one message with both pieces.
  await settings({judge:{judge:'typesafe'},words:[{text:'Look at'},{text:'the errors'}]});
  await listens();
  await speak();
  // The phrase takes 2.2 s and the short pause 0.5 s. After 10 s each piece ends, also without the short pause.
  await became('nobody asked the judge',() => core.judged.length === 1,7000);
  await page.waitForTimeout(1500);
  assert.equal((await prompts()).length,4,'a pause for thought sent a message');
  await keptAre('a piece that waits for the rest of its thought is no file',true,true,true,true,false);
  await speak();
  await became('the complete thought did not go',async () => (await prompts()).length === 5);
  assert.deepEqual([(await prompts())[4][0].text,core.judged],[MARK + '\n\nLook at the errors',['Look at','Look at the errors']]);
  await keptAre('a thought has not one file in place of its pieces',true,true,true,true,true);
  assert.deepEqual(core.by,Array(2).fill({source:'openai',model:'t'}));
  assert.deepEqual(await linesFrom(3),['rules','rules'],'the words that Try again sent and the next conversation');
  await rests();
  await state('Listening');
  await page.keyboard.press('Escape');
  // Without a choice the agent is the judge: each piece goes at once, and the mark tells that more can come.
  const visible = () => at('#chat .bubble:visible').count(),before = await visible();
  await settings({judge:{chime:false},words:[{text:'Look at'},{text:'the errors'}]});
  const tones = await page.evaluate(() => window.tones);
  await listens();
  await speak();
  await became('the first piece waited',async () => (await prompts()).length === 6);
  await speak();
  await became('the second piece did not go',async () => (await prompts()).length === 7);
  assert.deepEqual((await prompts()).slice(5).map(([{text}]) => text),['Look at','the errors'].map(words => PIECE + '\n\n' + words));
  assert.equal(await at('#chat').getByText('voice-conversation').count(),0,'the user sees the line for the agent');
  assert.deepEqual(await linesFrom(5),['rules','']);
  assert.equal(core.judged.length,2,'the words went to a judge that the user did not choose');
  // The second piece waits in a row of its own until the agent takes it. Then the chat shows them as one message, with one
  // text and one player.
  await became('the pieces stand apart',async () => await visible() === before + 1);
  const thought = at('#chat .bubble:visible',{hasText:'Look at the errors'}).last(),joined = thought.locator('.joined-sound audio');
  await thought.locator('.transcript').getByText('Look at the errors',{exact:true}).waitFor();
  assert.equal(await thought.locator('audio:visible').count(),1);
  const length = () => joined.evaluate(audio => audio.duration);
  await became('the pieces have no common sound',async () => await length() > 1);
  assert.equal(await page.evaluate(() => window.tones),tones,'the sound came although it is off');
  await shot('pieces');
  await thought.hover();
  await at('#chat .turn:has(.joined-sound)>.acts').getByTitle('Copy').click();
  await became('the words were not copied',async () => await page.evaluate(() => navigator.clipboard.readText()) === 'Look at the errors');
  // The next piece joins them while the player sounds, and does not stop it. After an answer a new message begins.
  await rests();
  await page.keyboard.press('Escape');
  await settings({words:[{text:'and fix them.'},{text:'Now the tests.'}]});
  await joined.evaluate(audio => {
    audio.playbackRate = .1;
    return audio.play();
  });
  await listens();
  await speak();
  const longer = at('#chat .bubble:visible',{hasText:'Look at the errors and fix them.'});
  await longer.waitFor();
  const player = longer.locator('.joined-sound audio');
  assert.deepEqual([await visible(),await player.evaluate(audio => audio.paused)],[before + 1,false],'the new piece stopped the player');
  const short = await player.evaluate(audio => audio.duration);
  await player.evaluate(audio => audio.pause());
  await became('the player lacks the new piece',() => player.evaluate((audio,short) => audio.duration > short + 1 && audio.currentTime > 0,short));
  await say('I look at them.');
  await became('the agent does not speak between the pieces',() => plays('I look at them.'));
  await speak();
  await at('#chat .bubble:visible',{hasText:'Now the tests.'}).waitFor();
  assert.equal(await visible(),before + 2,'the answer does not part the messages');
  await shot('parted');
  await rests();
  await page.keyboard.press('Escape');
  // An answer that comes while the user speaks waits. The words of the user make it too early: it does not sound, it does not
  // part the message, and the agent hears of it.
  await settings({words:[{text:'And now the mugs.'}]});
  const sent = (await prompts()).length,shown = await visible();
  await listens();
  await speak();
  await became('the user does not speak',() => row.evaluate(row => Number(row.style.getPropertyValue('--voice')) > .3));
  await page.waitForTimeout(300);
  await say('I look at the mugs.');
  await became('the words did not go',async () => (await prompts()).length > sent);
  const stateOf = id => page.evaluate(id => JSON.parse(sessionStorage.getItem('entries')).talk.filter(({customType,data}) => customType === 'speech-state' && data.id === id).map(({data}) => data.state),id);
  await became('the agent does not know that it was too early',async () => (await stateOf('m' + count)).join() === 'early');
  assert.equal(await at('.spoken',{hasText:'I look at the mugs.'}).count(),0,'an answer that nobody heard stands in the chat');
  await say('The mugs are fine.');
  await became('the agent does not speak after the pause',() => plays('The mugs are fine.'));
  assert.equal(await visible(),shown,'the early answer parts the message');
  await shot('early');
  await rests();
  await page.keyboard.press('Escape');
  await transcribedBy('As in Settings');
  await settings({judge:{judge:'nobody'},used:'nobody'});
  await hears(true);

  // Without a microphone the row tells it, and the next try starts a conversation.
  const microphoneIs = isThere => at('#input').evaluate((_,isThere) => {
    if (isThere) delete navigator.mediaDevices.getUserMedia;
    else navigator.mediaDevices.getUserMedia = async () => {throw new DOMException('gone','NotFoundError')};
  },isThere);
  await microphoneIs(false);
  await start.click();
  await at('#dictation').getByText('There is no microphone.').waitFor();
  await microphoneIs(true);
  await page.keyboard.press('Enter');
  await row.waitFor();
  await state('Listening');
  await page.keyboard.press('Escape');
  await at('#input').fill(DRAFT);
  assert.equal(await start.count(),0,'a draft has no Send');

  // The first message of a new chat can come from a conversation, and the conversation goes on.
  await reload(page);
  await page.evaluate(() => playApp({op:'join'}));
  await page.evaluate(() => fromApp({type:'agents',message:{op:'ready',agents:[{id:'pi',name:'Pi',options:[],audio:true}],folders:['~'],
    settings:{summaries:{enabled:false,prompt:null,agents:{}},extensions_off:[]},extensions:[]}}));
  speak = await giveVoice(app);
  await listens();
  await speak();
  await became('the first message of a chat did not go',async () => (await prompts()).length === 1);
  await at('#chat .bubble audio').waitFor();
  assert.equal(await row.isVisible(),true,'the conversation ended with the start of the agent');
  // An agent needs seconds for its first answer. An answer in the moment before the sidebar knows the new session stays silent.
  await became('the sidebar does not know the session of the new chat',() => page.evaluate(() =>
    [...frames.keys()].find(frame => frame.projects).projects.rows().some(({fields}) => fields.session === 'empty')));
  await page.evaluate(() => window.addEntry('empty','speech',{id:'new',text:'Here I am.'}));
  await state('Speaking');
  await speak();
  await became('the conversation stopped after the first message',async () => (await prompts()).length === 2);
  await shot('new-chat');
  assert.deepEqual(errors,[]);
  await browser.close();
  rmSync(folder,{recursive:true});
  console.log('A pause or a complete thought sends the message, the agent answers aloud, and nobody interrupts the other.');
})().catch(error => {console.error(error);process.exitCode = 1;process.exit()});
