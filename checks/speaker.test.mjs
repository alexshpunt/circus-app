// Who speaks in one chat: src/built-in/voice/speaker.js.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import test, {mock} from 'node:test';
import {setImmediate as turn} from 'node:timers/promises';

const createSpeaker = createRequire(import.meta.url)('../src/built-in/voice/speaker.js');
const NOW = Date.parse('2026-12-28T10:00:00Z'),MARINA = {model:'turbo',voice:'marina'};

// The speaker holds its locks for minutes, and the check does not wait for them.
mock.timers.enable({apis:['setTimeout']});

/** kept: what an earlier window left in the storage. */
function setup(kept = new Map()) {
  const made = [],states = [],marks = {};
  let hear,changedOutside;
  const speaker = createSpeaker({
    chats:{
      onEntry(type, run) { hear = run; },
      async addEntry(chat, type, {state}) { states.push([chat,state]); },
      isShown:() => true,mark(chat, mark) { marks[chat] = mark?.word; }
    },
    storage:{get:key => kept.get(key),set:(key, value) => kept.set(key,value),watch(run) {changedOutside = run}},
    speech:{
      state:() => ({isOn:true,chats:'all',speed:1}),problem:() => '',read:async () => {},
      async make(text, {who}) {
        made.push([text,who]);
        return {src:text};
      }
    },
    locks:{isTaken:async () => false,request:async (name, ...given) => given.at(-1)({name})},
    createPlayer:() => Object.assign(new EventTarget(),{dataset:{},async play() {},pause() {}}),
    clock:{now:() => NOW}
  });
  let count = 0;
  return {
    speaker,kept,made,states,marks,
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
  const {speaker,say,made} = setup(first.kept);
  assert.deepEqual(speaker.voiceOf('shop'),MARINA);
  await say('shop');
  assert.deepEqual(made,[['shop',MARINA]]);
  const other = setup(first.kept);
  await other.say('news');
  assert.deepEqual(other.made,[['news',undefined]]);
});

test('each sentence of a message has the voice of its chat', {timeout:5000}, async () => {
  const {speaker,say,made} = setup();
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

test('a silent chat makes no sound, and it keeps its voice', {timeout:5000}, async () => {
  const {speaker,say,made} = setup();
  speaker.setVoice('shop',MARINA);
  speaker.mute('shop',true);
  assert.equal(await say('shop'),'muted');
  assert.deepEqual(made,[]);
  speaker.mute('shop',false);
  assert.equal(await say('shop'),'speaking');
  assert.deepEqual(made,[['shop',MARINA]]);
});

test('a chat that the user silences in the other app stops at once, and stays silent', {timeout:5000}, async () => {
  const {speaker,say,change,states,marks} = setup(),key = JSON.stringify(['muted','shop']);
  assert.equal(await say('shop','The build is ready.'),'speaking');
  assert.equal(marks.shop,'Speaking');
  change(key,true);
  assert.equal(marks.shop,undefined);
  assert.equal(await say('shop','The tests passed.'),'muted');
  assert.equal(await say('news'),'speaking');
  change(key,undefined);
  assert.equal(speaker.isMuted('shop'),false);
  assert.deepEqual(states.map(([,state]) => state),['speaking','muted','speaking']);
});

test('a chat that was silent in an earlier version is silent for all apps', () => {
  const {speaker,kept} = setup(new Map([['muted',['shop']]]));
  assert.equal(speaker.isMuted('shop'),true);
  assert.equal(kept.get(JSON.stringify(['muted','shop'])),true);
  speaker.mute('shop',false);
  assert.equal(setup(kept).speaker.isMuted('shop'),false);
});

test('an answer does not begin while the user speaks, and new words of the user make it too early', {timeout:5000}, async () => {
  const {speaker,send,states} = setup(),page = speaker.join(() => 'shop',{player() {},changed() {}});
  page.talk(true);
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
