// Who speaks and when: src/built-in/voice/speaker.js.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import test, {mock} from 'node:test';
import {setImmediate as turn} from 'node:timers/promises';

const createSpeaker = createRequire(import.meta.url)('../src/built-in/voice/speaker.js');
const NOW = Date.parse('2026-12-28T10:00:00Z'),MARINA = {model:'turbo',voice:'marina'};

// The speaker holds its locks for minutes, and the check does not wait for them.
mock.timers.enable({apis:['setTimeout']});

/** kept: what an earlier window left in the storage. make: another way to a sound than the one that only notes it. */
function setup(kept = new Map(),{make} = {}) {
  const made = [],states = [],marks = {},players = [];
  let hear,changedOutside;
  const speaker = createSpeaker({
    chats:{
      onEntry(type, run) { hear = run; },
      async addEntry(chat, type, {state}) { states.push([chat,state]); },
      isShown:() => true,mark(chat, mark) { marks[chat] = mark?.word; }
    },
    storage:{get:key => kept.get(key),set:(key, value) => kept.set(key,value),watch(run) {changedOutside = run}},
    speech:{
      state:() => ({isOn:true,speed:1}),problem:() => '',read:async () => {},
      make:make ?? (async (text, {who,isKept,parts}) => {
        if (isKept && !kept.has(text)) throw new Error('no sound is kept');
        made.push(parts ? [text,who,parts] : [text,who]);
        return {src:text};
      })
    },
    locks:{isTaken:async () => false,request:async (name, ...given) => given.at(-1)({name})},
    createPlayer:src => {
      const player = Object.assign(new EventTarget(),{src,dataset:{},readyState:1,currentTime:0,duration:8,paused:true,
        async play() {player.paused = false},
        pause() {
          if (player.paused) return;
          player.paused = true;
          player.dispatchEvent(new Event('pause'));
        }});
      players.push(player);
      return player;
    },
    clock:{now:() => NOW}
  });
  let count = 0;
  /** The user talks with the agents of these chats. */
  const talk = (...ids) => ids.map(id => {
    const page = speaker.join(() => id,{player() {},changed() {}});
    page.talk(true);
    return page;
  });
  return {
    speaker,kept,made,states,marks,players,talk,
    /** The other app of this computer changed what both share. */
    change(key, value) {
      kept.set(key,value);
      changedOutside(key);
    },
    /** The agent of this chat says it, and the speaker decides as far as it can now. */
    async send(chat, text = chat) {
      hear({chat,time:NOW,data:{id:`${chat}-${++count}`,text}});
      for (let turns = 0; turns < 20; turns++) await turn();
    },
    /** Resolves when the agent of this chat knows what became of its message. */
    async say(chat, text = chat) {
      const before = states.length;
      hear({chat,time:NOW,data:{id:`${chat}-${++count}`,text}});
      while (states.length === before) {
        await turn();
        mock.timers.tick(100);
      }
      return states.at(-1)[1];
    }
  };
}

test('an own voice speaks only in its chat, also after a restart', {timeout:5000}, async () => {
  const first = setup();
  first.speaker.setVoice('shop',MARINA);
  const {speaker,say,made,talk} = setup(first.kept);
  talk('shop');
  assert.deepEqual(speaker.voiceOf('shop'),MARINA);
  await say('shop');
  assert.deepEqual(made,[['shop',MARINA]]);
  const other = setup(first.kept);
  other.talk('news');
  await other.say('news');
  assert.deepEqual(other.made,[['news',undefined]]);
});

test('each sentence of a message has the voice of its chat', {timeout:5000}, async () => {
  const {speaker,say,made,talk} = setup();
  talk('shop');
  speaker.setVoice('shop',MARINA);
  await say('shop','The build is ready. The tests passed.');
  assert.deepEqual(made.slice(0,2),[['The build is ready.',MARINA],['The tests passed.',MARINA]]);
});

test('a chat that follows the settings again leaves the others as they are', () => {
  const {speaker} = setup();
  speaker.setVoice('shop',MARINA);
  speaker.setVoice('news',MARINA);
  speaker.setVoice('shop');
  assert.equal(speaker.voiceOf('shop'),undefined);
  assert.deepEqual(speaker.voiceOf('news'),MARINA);
});

test('an agent speaks only in a conversation', {timeout:5000}, async () => {
  const {say,made,marks,talk} = setup();
  assert.equal(await say('shop'),'idle');
  assert.deepEqual(made,[]);
  const [page] = talk('shop');
  assert.equal(await say('shop','The build is ready.'),'speaking');
  assert.equal(marks.shop,'Speaking');
  assert.equal(await say('news'),'idle');
  page.talk(false);
  assert.equal(await say('shop','The tests passed.'),'idle');
});

test('an answer does not begin while the user speaks, and new words of the user make it too early', {timeout:5000}, async () => {
  const {send,states,talk} = setup(),[page] = talk('shop','news');
  page.yield(true);
  await send('shop','Too early.');
  assert.deepEqual(states,[]);
  // A sigh ends without words, so the answer comes.
  page.yield(false);
  await turn();
  assert.deepEqual(states,[['shop','speaking']]);
  // It speaks on when the user begins, also after new words.
  page.yield(true);
  page.overtake();
  assert.equal(states.length,1);
  await send('shop','It is overtaken.');
  await send('news','Another chat waits for its turn.');
  page.overtake();
  assert.deepEqual(states.slice(1),[['news','waits'],['shop','early']]);
});

test('the user hears a message at once on request, also while speaking', {timeout:5000}, async () => {
  const {speaker} = setup(),page = speaker.join(() => 'shop',{player() {},changed() {}});
  page.yield(true);
  speaker.play({id:'old',chat:'shop',text:'Again.'});
  for (let turns = 0; turns < 20; turns++) await turn();
  assert.equal(speaker.message('old').state,'speaking');
});

test('an answer that the user wants to hear comes in pieces and leaves no history', {timeout:5000}, async () => {
  const {speaker,made,states,marks} = setup(new Map([['voices',{shop:MARINA}]]));
  const long = `${'It takes many words '.repeat(60).trim()}.`;
  let changes = 0;
  speaker.watchReadings(() => changes++);
  speaker.read({id:'r1',chat:'shop',text:`The tests passed.\n${long}`});
  assert.equal(speaker.isReading('r1'),true);
  for (let turns = 0; turns < 20; turns++) await turn();
  assert.equal(made[0][0],'The tests passed.');
  assert.deepEqual(made[0][1],MARINA);
  // A service takes at most 1,000 letters, so the text comes in pieces, and the whole sound is put together from them.
  assert.equal(made.length,4);
  assert.ok(made.slice(0,3).every(([words]) => words.length <= 900));
  assert.equal(made[3][2].length,3);
  assert.equal(marks.shop,'Speaking');
  speaker.stopReading('r1');
  assert.equal(speaker.isReading('r1'),false);
  assert.equal(marks.shop,undefined);
  assert.deepEqual(states,[]);
  assert.ok(changes >= 2);
});

test('the user can pause a reading, go anywhere in it and change its speed', {timeout:5000}, async () => {
  const {speaker,players,made,talk,send} = setup();
  talk('shop','news');
  speaker.read({id:'r1',chat:'shop',text:'The tests passed. The shop is open.'});
  for (let turns = 0; turns < 20; turns++) await turn();
  // The first piece gave its place to the whole sound.
  assert.equal(players.at(-1).paused,false);
  assert.equal(players.at(-1).src,'The tests passed. The shop is open.');
  assert.deepEqual(speaker.playback(),{chat:'shop',id:'r1',text:'The tests passed. The shop is open.',isPaused:false,time:0,duration:8,speed:1,volume:1});
  speaker.toggle();
  speaker.seek(5);
  assert.deepEqual([speaker.playback().isPaused,speaker.playback().time,players.at(-1).paused],[true,5,true]);
  speaker.toggle();
  assert.equal(players.at(-1).paused,false);
  // A paused sound does not keep an agent quiet.
  speaker.toggle();
  await send('news','Tea is ready.');
  assert.equal(speaker.playback().chat,'news');
  assert.equal(speaker.isReading('r1'),false);
  speaker.close();
  assert.equal(speaker.playback(),undefined);
  assert.equal(made.filter(([words]) => words === 'The tests passed.').length,1);
});

test('the volume stays for all later sounds, and the stop button goes to the start', {timeout:5000}, async () => {
  const {speaker,players,kept} = setup();
  const read = async id => {
    speaker.read({id,chat:'shop',text:`The tests passed. The shop ${id} is open.`});
    for (let turns = 0; turns < 20; turns++) await turn();
  };
  await read('r1');
  speaker.setVolume(.4);
  assert.deepEqual([players.at(-1).volume,kept.get('volume')],[.4,.4]);
  speaker.seek(5);
  speaker.rewind();
  assert.deepEqual([speaker.playback().isPaused,speaker.playback().time],[true,0]);
  speaker.mute();
  await read('r2');
  assert.deepEqual([speaker.playback().volume,players.at(-1).muted],[0,true]);
  speaker.mute();
  assert.deepEqual([speaker.playback().volume,players.at(-1).muted],[.4,false]);
  // A press on the sign of a volume that stands at zero must bring a sound.
  speaker.setVolume(0);
  speaker.mute();
  assert.equal(speaker.playback().volume,1);
  speaker.close();
});

test('a text whose sound is kept is not paid twice', {timeout:5000}, async () => {
  const {speaker,made} = setup(new Map([['The tests passed. The shop is open.',true]]));
  speaker.read({id:'r1',chat:'shop',text:'The tests passed. The shop is open.'});
  for (let turns = 0; turns < 20; turns++) await turn();
  assert.deepEqual(made.map(([words]) => words),['The tests passed. The shop is open.']);
  assert.equal(speaker.playback().duration,8);
});

test('a text that was read is known in its voice, and another voice has to read it anew', {timeout:5000}, async () => {
  const {speaker} = setup();
  const words = 'The tests passed. The shop is open.';
  assert.equal(speaker.isKept('shop',words),false);
  speaker.read({id:'r1',chat:'shop',text:words});
  for (let turns = 0; turns < 20; turns++) await turn();
  assert.equal(speaker.isKept('shop',words),true);
  assert.equal(speaker.isKept('shop',words + ' One more line.'),false);
  speaker.setVoice('shop',{model:'tts',voice:'onyx'});
  assert.equal(speaker.isKept('shop',words),false);
  speaker.close();
});

test('a reading that gets no sound tells why', {timeout:5000}, async () => {
  const {speaker,states} = setup(new Map(),{make:async () => {throw new Error('no credit left')}});
  const reason = await new Promise(failed => speaker.read({id:'r1',chat:'shop',text:'The tests passed.',failed}));
  assert.equal(reason,'no credit left');
  assert.equal(speaker.isReading('r1'),false);
  assert.deepEqual(states,[]);
});
