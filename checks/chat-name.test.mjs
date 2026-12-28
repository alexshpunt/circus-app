// The title from the agent stays known while a name from the user hides it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { hear, rename, reset } = createRequire(import.meta.url)('../src/chat-name.js');

test('a name from the user hides later titles from the agent, and a reset shows the last one', () => {
  const chat = {title:'Fix the build of the shop'};
  hear(chat,'Shop build');
  assert.equal(chat.title,'Shop build');
  rename(chat,'My shop');
  hear(chat,'Shop build and deploy');
  assert.equal(chat.title,'My shop');
  reset(chat,chat.defaultTitle);
  assert.equal(chat.title,'Shop build and deploy');
  hear(chat,'Shop deploy');
  assert.equal(chat.title,'Shop deploy','the agent names the chat again');
});

test('without a title from the agent the name from before the first rename is the default one', () => {
  const chat = {title:'Fix the build of the shop'};
  rename(chat,'Shop');
  rename(chat,'My shop');
  assert.equal(chat.defaultTitle,'Fix the build of the shop');
});
