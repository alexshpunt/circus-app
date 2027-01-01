// The messages that agents speak: who speaks and when, the player in the chat, the card of the chat and the settings.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const {reload} = require('./lib/native.cjs');
const {wav} = require('./lib/wav.cjs');
const FOLDER = '/home/ada/shop';
const TURBO = 'elevenlabs/eleven-v4-turbo';

/** `circus voice` with one service that speaks. */
function createVoice() {
  const local = {id:'supertonic-3',name:'Supertonic 3',about:'31 languages.',megabytes:515,isReady:false};
  const voice = {local,isOn:false,speed:1,chats:'open',isReady:false,model:TURBO,voice:'nikolay',made:[],credit:[],kept:new Set(),connected:[],seconds:3,turns:{judge:'agent',chime:true},judges:[{id:'typesafe',name:'TypeSafe',isReady:false}]};
  const state = () => ({settings:{turns:voice.turns},...(voice.isReady || local.isReady) && {model:voice.model,voice:voice.voice},isOn:voice.isOn && (voice.isReady || local.isReady),speed:voice.speed,chats:voice.chats,
    here:[{...local}],models:[...local.isReady ? [{id:local.id,service:'here',name:local.name,voices:[{id:'M1',name:'Male 1'}]}] : [],...voice.isReady ? [{id:TURBO,service:'openrouter',name:'ElevenLabs v4 Turbo',minute:.03,voices:[{id:'nikolay',name:'Nikolay'},{id:'sarah',name:'Sarah'}]}] : []],
    services:[{id:'openrouter',name:'OpenRouter',keyPage:'openrouter.ai/keys',isReady:voice.isReady},{id:'openai',name:'OpenAI',isReady:false},{id:'server',name:'Own server',isReady:false}]});
  voice.run = argv => {
    const [,action,...words] = argv,option = name => words[words.indexOf('--' + name) + 1];
    if (voice.isBroken) return {error:'voice.json is not valid JSON.'};
    if (action === 'speak') {
      const text = words.at(-1),id = option('id'),isKept = voice.kept.has(id);
      if (words.includes('--kept') && !isKept) return {error:'this computer has no sound of this message'};
      const parts = words.includes('--parts') ? option('parts').split(',') : [];
      if (parts.some(part => !voice.kept.has(part))) return {error:'a sentence has no sound'};
      if (!isKept && !parts.length) voice.made.push(text);
      if (voice.problem) return {error:voice.problem};
      voice.kept.add(id);
      return {data:wav(voice.seconds * (parts.length || 1)).toString('base64'),mimeType:'audio/wav',...!isKept && text.includes('ten minutes') && {said:'I fix it in a couple of minutes.'}};
    }
    if (action === 'download') {
      local.loaded = 100;
      return new Promise(resolve => {
        voice.finish = isReady => {
          delete local.loaded;
          local.isReady = isReady;
          resolve(state());
        };
      });
    }
    if (action === 'credit') return {services:voice.isReady ? voice.credit : []};
    if (action === 'turns') {
      const [judge] = words;
      if (option('key') === 'wrong') return {error:'TypeSafe does not accept this key.'};
      if (words.includes('--key')) voice.judges[0].isReady = true;
      if (words.includes('--chime')) voice.turns = {...voice.turns,chime:option('chime') === 'on'};
      else if (judge) voice.turns = {...voice.turns,judge};
      return {...voice.turns,judges:voice.judges};
    }
    if (action === 'cancel') voice.finish(false);
    if (action === 'forget') local.isReady = false;
    if (action === 'connect') {
      voice.connected.push(words);
      if (option('key') === 'wrong') return {error:'OpenRouter does not accept this key.'};
      voice.isReady = true;
    }
    if (words.includes('--on')) voice.isOn = true;
    if (words.includes('--off')) voice.isOn = false;
    for (const name of ['model','voice','chats']) if (words.includes('--' + name)) voice[name] = option(name);
    if (words.includes('--speed')) voice.speed = Number(option('speed'));
    return state();
  };
  return voice;
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
  const page = await (await browser.newContext({viewport:{width:1200,height:800},permissions:['microphone']})).newPage(),errors = [],voice = createVoice();
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  await page.exposeFunction('runCommand',voice.run);
  const shot = async name => {if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/spoken-${name}.png`})};
  const said = (from_user,text) => ({from_user,text,time:'2026-12-28T10:00:00Z'});
  const talk = [said(true,'Build it'),said(false,'It is ready.')];
  await openWithDisks(page,{disks:{'':createDisk(FOLDER,{})},talks:{shop:talk,news:talk}});
  await openChat(page,{title:'News',session:'news',folder:FOLDER});
  await openChat(page,{title:'Shop',session:'shop',folder:FOLDER});
  // The app gives each new page an empty press, see LetSpeak in windows/SessionWindow.cs.
  const letSpeak = async () => (await page.context().newCDPSession(page)).send('Runtime.evaluate',{expression:'0',userGesture:true});
  await letSpeak();
  const app = appOf(page),at = (selector, options) => app.locator(selector,options),side = page.locator('#projects');
  const card = name => side.locator('.row.topic').filter({hasText:name}),stop = name => card(name).getByRole('button',{name:'Stop speaking'});
  const spoken = text => at('.spoken').filter({hasText:text}),player = text => spoken(text).locator('audio');
  let count = 0;
  const say = async (session, text) => {
    const id = `m${++count}`;
    await page.evaluate(([session,data]) => window.addEntry(session,'speech',data),[session,{id,text}]);
    return id;
  };
  const statesOf = (session, id) => page.evaluate(([session,id]) => (JSON.parse(sessionStorage.getItem('entries'))?.[session] ?? [])
    .filter(({customType,type,data}) => [customType,type].includes('speech-state') && data.id === id).map(({data}) => data.state),[session,id]);
  const became = async (session, id, states) => {
    for (let tries = 0; tries < 60; tries++) {
      if (JSON.stringify(await statesOf(session,id)) === JSON.stringify(states)) return;
      await page.waitForTimeout(100);
    }
    assert.deepEqual(await statesOf(session,id),states);
  };
  const ready = text => player(text).evaluate(audio => new Promise((resolve,reject) => {
    if (audio.readyState) return resolve();
    audio.addEventListener('loadedmetadata',resolve);
    setTimeout(() => reject(new Error('the player has no sound')),6000);
  }));
  const plays = async (text, isPlaying) => {
    for (let tries = 0; tries < 60; tries++) {
      if (await player(text).count() && await player(text).evaluate(audio => !audio.paused) === isPlaying) return;
      await page.waitForTimeout(100);
    }
    assert.fail(`${text}: ${isPlaying ? 'is silent' : 'still speaks'}`);
  };
  const speechOfAgents = () => page.evaluate(() => window.brought.find(({name}) => name === 'voice')?.instructions);

  // Without a choice of the user nobody speaks, no text leaves the computer, and the agents do not hear of speech.
  await at('#chat').getByText('It is ready.').waitFor();
  let id = await say('shop','Nobody hears this.');
  await became('shop',id,['off']);
  await spoken('Nobody hears this.').getByRole('button',{name:'Listen'}).waitFor();
  assert.deepEqual(voice.made,[]);
  assert.equal(await speechOfAgents(),undefined);

  // Settings: the first service turns speech on.
  await page.locator('#foot').getByRole('button',{name:'Settings'}).click();
  await at('#sections').getByRole('button',{name:'Spoken messages'}).click();
  const voicePage = at('#settings .voice').filter({hasText:'Agents can speak'}),form = voicePage.locator('form');
  const isOn = voicePage.getByRole('radio',{name:'Agents can speak'}),row = name => voicePage.locator(`[data-row=${name}]`);
  assert.equal(await isOn.isDisabled(),true,'speech has a switch without anybody who speaks');
  assert.equal(await row('voice').isVisible(),false);
  await shot('settings-new');
  // A model of this computer: a cancelled download, then one that turns speech on, and its end.
  const local = voicePage.locator('[data-list=here] li');
  await local.getByRole('button',{name:'Download'}).click();
  await local.getByText('100 MB of 515 MB').waitFor();
  await shot('download');
  await local.getByRole('button',{name:'Cancel'}).click();
  await local.getByRole('button',{name:'Download'}).click();
  await local.locator('progress').waitFor();
  Object.assign(voice,{model:'supertonic-3',voice:'M1'});
  voice.finish(true);
  await row('voice').waitFor();
  assert.match(await row('voice').locator('.settings-pick').innerText(),/Male 1/);
  assert.equal(await isOn.isChecked(),true);
  await shot('settings-local');
  await local.getByRole('button',{name:'Remove'}).click();
  await row('voice').waitFor({state:'hidden'});
  Object.assign(voice,{isOn:false,model:TURBO,voice:'nikolay'});
  await voicePage.locator('[data-setup=openrouter]').click();
  await form.locator('[name=key]').fill('wrong');
  await form.getByRole('button',{name:'Save'}).click();
  await form.locator('[data-error=save]').filter({hasText:/\S/}).waitFor();
  const openrouter = voicePage.locator('[data-list=services] li').filter({hasText:'OpenRouter'}),billing = {id:'openrouter',page:'https://example.com/credits'};
  voice.credit = [{...billing,problem:'OpenRouter did not answer in time.',text:'OpenRouter did not answer in time.'}];
  await form.locator('[name=key]').fill('right');
  await form.getByRole('button',{name:'Save'}).click();
  await row('voice').waitFor();
  // A service that does not answer costs only its own line.
  await openrouter.getByText('OpenRouter did not answer in time.').waitFor();
  await shot('settings-no-credit');
  voice.credit = [{...billing,text:'$74.75 left. This key can spend $3.00 more of its limit of $10.00.'}];
  await openrouter.getByRole('button',{name:'Edit'}).click();
  await openrouter.getByRole('button',{name:'Cancel'}).click();
  await openrouter.getByText('$74.75 left. This key can spend $3.00 more').waitFor();
  assert.equal(await openrouter.getByRole('link',{name:'Open billing'}).getAttribute('href'),billing.page);
  assert.equal(await isOn.isChecked(),true);
  assert.ok((await speechOfAgents()).some(line => line.includes('circus voice say')));
  await shot('settings');
  await row('speed').locator('.settings-pick').click();
  await at('.pop.show .pop-row',{hasText:'1.75×'}).click();
  await row('voice').getByRole('button',{name:'Stop'}).click();
  await row('voice').getByRole('button',{name:'Listen'}).waitFor();
  assert.equal(voice.speed,1.75);
  // The conversation: who finds the end of a thought, and the sound. A service needs its key first.
  const talkRow = name => at(`[data-talk=${name}]`),choose = async (name, text) => {
    await talkRow(name).click();
    await at('.pop.show .pop-row',{hasText:text}).click();
  };
  await talkRow('judge').getByText('At once, in pieces').first().waitFor();
  await choose('judge','After a pause');
  await at('.voice').getByText('Each longer pause sends your words.').waitFor();
  assert.equal(voice.turns.judge,'nobody');
  await choose('judge','TypeSafe');
  const keyForm = at('.voice form:visible');
  await keyForm.locator('[name=key]').press('Escape');
  await keyForm.waitFor({state:'hidden'});
  assert.equal(await talkRow('judge').isVisible(),true,'Escape closed the settings');
  await choose('judge','TypeSafe');
  await keyForm.locator('[name=key]').fill('wrong');
  await keyForm.getByRole('button',{name:'Save'}).click();
  await keyForm.getByText('TypeSafe does not accept this key.').waitFor();
  await keyForm.locator('[name=key]').fill('right');
  await keyForm.getByRole('button',{name:'Save'}).click();
  await talkRow('judge').getByText('When the thought is complete').first().waitFor();
  assert.equal(voice.turns.judge,'typesafe');
  await choose('chime','Off');
  await talkRow('chime').getByText('Off',{exact:true}).first().waitFor();
  assert.equal(voice.turns.chime,false);
  await shot('conversation-settings');
  await choose('judge','At once, in pieces');
  await page.keyboard.press('Escape');

  // The open chat speaks in the player of its message, and its card shows that. The button on the card stops it.
  id = await say('shop','The tests passed.');
  await plays('The tests passed.',true);
  await became('shop',id,['speaking']);
  assert.equal(await player('The tests passed.').evaluate(audio => audio.playbackRate),1.75);
  await card('Shop').getByText('Speaking').waitFor();
  await page.waitForTimeout(500);
  await shot('speaking');
  await stop('Shop').click();
  await plays('The tests passed.',false);
  await stop('Shop').waitFor({state:'detached'});

  // One after the other. A chat that is not open stays silent.
  voice.seconds = 2;
  const [first,second,far] = [await say('shop','First one.'),await say('shop','Second one.'),await say('news','Nobody looks here.')];
  await became('news',far,['closed']);
  assert.ok(!voice.made.includes('Nobody looks here.'),'a chat that nobody opened gets a sound');
  await plays('First one.',true);
  await plays('Second one.',true);
  await plays('First one.',false);
  await became('shop',first,['speaking']);
  await became('shop',second,['waits','speaking']);

  // Another window of the computer speaks.
  await stop('Shop').click();
  await stop('Shop').waitFor({state:'detached'});
  await page.evaluate(() => {navigator.locks.request('circus.speech',() => new Promise(resolve => {window.endTurn = resolve}))});
  id = await say('shop','After the other window.');
  await became('shop',id,['waits']);
  await page.evaluate(() => endTurn());
  await became('shop',id,['waits','speaking']);
  await stop('Shop').click();
  // A mistake in the file of the settings is not a choice of the user.
  voice.isBroken = true;
  id = await say('shop','Who reads the settings?');
  await became('shop',id,['failed']);
  await spoken('Who reads the settings?').getByText('not valid JSON').waitFor();
  voice.isBroken = false;

  // The user records: the agent stops and goes on after that.
  voice.seconds = 6;
  await say('shop','A long report.');
  await plays('A long report.',true);
  await page.evaluate(() => tell('shop',{sessionUpdate:'session_info_update',_meta:{'app.circus/audio':true}}));
  await at('#dictate').click();
  await plays('A long report.',false);
  await stop('Shop').waitFor();
  const next = await say('shop','After the recording.');
  await became('shop',next,['waits']);
  await at('#dropTake').click();
  await plays('A long report.',true);
  // A press of the user on the player gives the turn to the next one.
  await player('A long report.').evaluate(audio => audio.pause());
  await plays('After the recording.',true);
  // An old message takes the turn.
  await player('A long report.').evaluate(audio => audio.play());
  await plays('After the recording.',false);
  await stop('Shop').click();

  // A message that waits and that the user plays does not come a second time.
  await stop('Shop').waitFor({state:'detached'});
  await say('shop','A longer report.');
  await plays('A longer report.',true);
  await say('shop','Played by hand.');
  await player('Played by hand.').evaluate(audio => audio.play());
  await plays('A longer report.',false);
  await player('Played by hand.').evaluate(audio => audio.pause());
  await stop('Shop').waitFor({state:'detached'});
  await page.waitForTimeout(1000);
  assert.ok(await player('Played by hand.').evaluate(audio => audio.paused),'a message that the user played speaks again');

  // Other words than the text, and a failure with its reason.
  voice.seconds = 1;
  await say('shop','I fix it in ten minutes.');
  await spoken('I fix it in ten minutes.').getByText('a couple of minutes').waitFor();
  await stop('Shop').waitFor({state:'detached'});
  voice.problem = 'OpenRouter has no credit left.';
  id = await say('shop','This one fails.');
  await became('shop',id,['failed']);
  await spoken('This one fails.').getByRole('alert').getByText(voice.problem).waitFor();
  await shot('failed');
  voice.problem = '';
  await spoken('This one fails.').getByRole('button',{name:'Try again'}).click();
  await became('shop',id,['failed','speaking']);
  assert.equal(await spoken('This one fails.').getByRole('alert').count(),0);
  await stop('Shop').waitFor({state:'detached'});

  // The menu of the chat makes it silent, at once and later.
  voice.seconds = 6;
  await say('shop','Too long for me.');
  await plays('Too long for me.',true);
  await card('Shop').click({button:'right'});
  await app.locator('.sidebar-menu.show').getByRole('menuitem',{name:'Turn Off Speech'}).click();
  await plays('Too long for me.',false);
  id = await say('shop','Muted.');
  await became('shop',id,['muted']);
  // It has its player at once, and the user can still hear it.
  await ready('Muted.');
  assert.equal(await spoken('Muted.').getByRole('button').count(),0);
  await plays('Muted.',false);
  await player('Muted.').evaluate(audio => audio.play());
  await plays('Muted.',true);
  await became('shop',id,['muted']);
  await stop('Shop').click();
  // Other words that come with a silent message stay in the history.
  id = await say('shop','I look at it for ten minutes.');
  await spoken('I look at it').getByText('a couple of minutes').waitFor();
  await became('shop',id,['muted']);

  // After a new start the messages are there, and nothing speaks by itself.
  await reload(page);
  await openChat(page,{title:'Shop',session:'shop',folder:FOLDER});
  const paid = voice.made.length;
  await player('The tests passed.').waitFor();
  await spoken('The tests passed.').scrollIntoViewIfNeeded();
  await ready('The tests passed.');
  await page.waitForTimeout(500);
  assert.ok(await at('.spoken audio').evaluateAll(all => all.every(audio => audio.paused)),'an old message speaks again');
  assert.equal(voice.made.length,paid,'a kept sound costs again');
  // Its text came while speech was off, so only a press may send it.
  await spoken('Nobody hears this.').getByRole('button',{name:'Listen'}).click();
  await plays('Nobody hears this.',true);
  await stop('Shop').click();
  await spoken('I look at it').getByText('a couple of minutes').waitFor();
  // Nobody pressed anything in this page, and the agent still speaks.
  await letSpeak();
  voice.seconds = 2;
  id = await say('shop','The build is ready.');
  await plays('The build is ready.',true);
  await became('shop',id,['speaking']);
  await stop('Shop').press('Enter');
  await plays('The build is ready.',false);
  // The voice begins while the agent still writes the command, and nothing sounds or costs twice.
  await stop('Shop').waitFor({state:'detached'});
  await page.evaluate(() => {window.played = []});
  for (const frame of page.frames()) await frame.evaluate(() => {
    const {play} = HTMLMediaElement.prototype;
    HTMLMediaElement.prototype.play = function () {
      top.played.push({isInChat:this.isConnected,from:this.currentTime,at:Date.now()});
      return play.call(this);
    };
  });
  let calls = 0;
  const writes = async command => {
    const toolCallId = `c${++calls}`,call = update => page.evaluate(update => tell('shop',{sessionUpdate:'tool_call_update',...update}),{toolCallId,...update});
    await call({name:'bash',title:'bash',kind:'execute',status:'pending'});
    const adds = text => call({_meta:{'app.circus/inputChunk':text}});
    await adds('{"command":"' + JSON.stringify(command).slice(1,-1));
    return {adds,runs:whole => call({kind:'execute',status:'in_progress',rawInput:{command:whole}}),ends:status => call({status})};
  };
  const played = () => page.evaluate(() => window.played),paidNow = () => voice.made.slice(voice.before);
  const playedTimes = async (wanted, problem) => {
    for (let tries = 0; tries < 60; tries++) {
      if ((await played()).length === wanted) return;
      await page.waitForTimeout(100);
    }
    assert.fail(`${problem}: ${JSON.stringify(await played())}`);
  };
  voice.before = voice.made.length;
  let command = await writes('circus voice say "I found the error. The sum');
  await playedTimes(1,'the first sentence waits for the end of the command');
  assert.deepEqual(paidNow(),['I found the error.']);
  await stop('Shop').waitFor();
  await command.adds(' is wrong. I fix it now.\\""}');
  const report = 'I found the error. The sum is wrong. I fix it now.';
  await command.runs(`circus voice say "${report}"`);
  id = await say('shop',report);
  await spoken(report).scrollIntoViewIfNeeded();
  await became('shop',id,['speaking']);
  await command.ends('completed');
  await playedTimes(2,'the player does not take over');
  const [,rest] = await played();
  assert.ok(rest.isInChat && Math.abs(rest.from - 2) < .2,`the player goes on at ${rest.from} s`);
  await shot('early');
  await stop('Shop').waitFor({state:'detached'});
  await page.waitForTimeout(800);
  assert.equal((await played()).length,2,'a sentence speaks twice');
  assert.deepEqual(paidNow(),['I found the error.','The sum is wrong.','I fix it now.']);

  // After real work the sound is ready, but it waits for the message.
  voice.before = voice.made.length;
  command = await writes('npm test && circus voice say "The tests passed again."');
  await command.adds('"}');
  await command.runs('npm test && circus voice say "The tests passed again."');
  await page.waitForTimeout(700);
  assert.deepEqual([paidNow(),(await played()).length],[['The tests passed again.'],2]);
  id = await say('shop','The tests passed again.');
  await became('shop',id,['speaking']);
  await command.ends('completed');
  await stop('Shop').waitFor({state:'detached'});
  assert.deepEqual([paidNow(),(await played()).length],[['The tests passed again.'],3]);

  // The user stops the agent in the middle of the command. The same words speak again later.
  command = await writes('circus voice say "This stops here. And');
  await playedTimes(4,'the sentence is silent');
  await command.ends('cancelled');
  await stop('Shop').waitFor({state:'detached'});
  id = await say('shop','This stops here.');
  await became('shop',id,['speaking']);
  await stop('Shop').waitFor({state:'detached'});
  // A stop of the user during the first sentence ends the whole message.
  voice.before = voice.made.length;
  command = await writes('circus voice say "Nobody wants this. And');
  await playedTimes(6,'the sentence is silent');
  await stop('Shop').click();
  await command.runs('circus voice say "Nobody wants this. And not this."');
  id = await say('shop','Nobody wants this. And not this.');
  await became('shop',id,['speaking']);
  await page.waitForTimeout(1200);
  assert.equal((await played()).length,6,'the message speaks after a stop');
  await spoken('Nobody wants this.').scrollIntoViewIfNeeded();
  await ready('Nobody wants this.');
  // An agent that gives only complete commands begins with the first sentence too.
  voice.before = voice.made.length;
  id = await say('shop','It came at once. In two parts.');
  await spoken('It came at once.').scrollIntoViewIfNeeded();
  await became('shop',id,['speaking']);
  await stop('Shop').waitFor({state:'detached'});
  assert.deepEqual(paidNow(),['It came at once.','In two parts.']);
  // On a slow machine the whole sound is there before the first sentence begins, and its player plays all of it.
  const last = (await played()).slice(6),isWhole = last.length === 1 && last[0].isInChat && last[0].from === 0;
  assert.ok(isWhole || last.length === 2,`not each part sounds once: ${JSON.stringify(last)}`);
  await ready('It came at once.');
  // A service that fails in the middle tells it once.
  voice.problem = 'OpenRouter has no credit left.';
  command = await writes('circus voice say "It fails early. And');
  await page.waitForTimeout(300);
  await command.runs('circus voice say "It fails early. And late."');
  id = await say('shop','It fails early. And late.');
  await became('shop',id,['failed']);
  voice.problem = '';
  await spoken('It fails early.').getByRole('button',{name:'Try again'}).click();
  await became('shop',id,['failed','speaking']);
  await stop('Shop').click();

  for (const width of [1200,380]) {
    await page.setViewportSize({width,height:800});
    const box = await spoken('The tests passed.').boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= width,`a spoken message leaves the window at ${width}px`);
    await shot('reopened-' + width);
  }
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('Spoken messages work');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
