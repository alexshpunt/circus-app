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
  const made = [],states = [];
  let hear;
  const speaker = createSpeaker({
    chats:{
      onEntry(type, run) { hear = run; },
      async addEntry(chat, type, {state}) { states.push([chat,state]); },
      isShown:() => true,mark() {}
    },
    storage:{get:key => kept.get(key),set:(key, value) => kept.set(key,value)},
    speech:{
      state:() => ({isOn:true,chats:'all',speed:1}),problem:() => '',read:async () => {},
      async make(text, {who}) {
        made.push([text,who]);
        return {src:text};
      }
    },
    locks:{query:async () => ({held:[]}),request:async (name, ...given) => given.at(-1)({name})},
    createPlayer:() => Object.assign(new EventTarget(),{dataset:{},async play() {},pause() {}}),
    clock:{now:() => NOW}
  });
  let count = 0;
  return {
    speaker,kept,made,states,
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
