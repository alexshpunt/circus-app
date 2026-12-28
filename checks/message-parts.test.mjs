// What goes with the next message besides the text of the user.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const createMessageParts = createRequire(import.meta.url)('../src/message-parts.js');

function createChat() {
  const chat = {isReady:true,text:' Hello ',sent:[],changes:0};
  chat.parts = createMessageParts({canSend:() => chat.isReady,message:() => chat.text,submit:(alt,batch) => chat.sent.push([alt,batch]),changed:() => {chat.changes++}});
  return chat;
}
/** A part that has one text until a message takes it. */
function createPart(text,more) {
  const part = {isFull:true,has:() => part.isFull,take() {
    part.isFull = false;
    return {text,marks:[text]};
  },...more};
  return part;
}

test('a message takes the text of the user and of each part that has something',() => {
  const {parts,sent} = createChat(),order = [];
  assert.equal(parts.has(),false);
  parts.add(createPart('One',{sent:() => order.push('one')}));
  parts.add({has:() => false,take:() => assert.fail('it has nothing')});
  parts.add(createPart('Two',{sent:() => order.push('two')}));
  assert.equal(parts.has(),true);
  parts.send(true);
  assert.deepEqual(sent,[[true,{value:'Hello\n\nOne\n\nTwo',marks:['One','Two']}]]);
  assert.deepEqual(order,['one','two']);
  assert.equal(parts.has(),false);
});

test('a part without marks and without a text of the user is a message too',() => {
  const chat = createChat();
  chat.text = '';
  chat.parts.add({has:() => true,take:() => ({text:'Alone'})});
  chat.parts.send(false);
  assert.deepEqual(chat.sent,[[false,{value:'Alone'}]]);
});

test('a part that rides goes with a message and does not make one',() => {
  const {parts,sent} = createChat();
  parts.add(createPart('Rider',{rides:true}));
  assert.equal(parts.has(false),false);
  assert.equal(parts.has(true),true);
  parts.add(createPart('One'));
  assert.equal(parts.has(false),true);
  parts.send(false);
  assert.equal(sent[0][1].value,'Hello\n\nRider\n\nOne');
});

test('the message waits for a part, and nothing is taken when it cannot go',() => {
  const chat = createChat(),{parts,sent} = chat;
  let go;
  const held = createPart('Held',{hold:next => {go = next}}),leaving = createPart('Gone');
  parts.add(held);
  const {remove} = parts.add(leaving);
  parts.send(false);
  assert.deepEqual(sent,[]);
  chat.isReady = false;
  go();
  assert.deepEqual(sent,[]);
  assert.ok(held.isFull && leaving.isFull);
  chat.isReady = true;
  parts.send(false);
  remove();
  go();
  assert.deepEqual(sent,[[false,{value:'Hello\n\nHeld',marks:['Held']}]]);
  assert.ok(leaving.isFull,'a part that is gone gave something');
});

test('a part that fails does not make an empty message, which would stop the agent',() => {
  const chat = createChat();
  chat.text = '';
  chat.parts.add({has:() => true,take() {}});
  chat.parts.send(false);
  assert.deepEqual(chat.sent,[]);
});

test('the message field draws again when a part comes, changes and goes',() => {
  const chat = createChat(),{update,remove} = chat.parts.add(createPart('One'));
  assert.equal(chat.changes,1);
  update();
  assert.equal(chat.changes,2);
  remove();
  remove();
  assert.equal(chat.changes,3);
});

test('the chat keeps what it saved while no part saves anything',() => {
  const {parts} = createChat();
  assert.equal(parts.snapshot([],[]),undefined);
  parts.add({has:() => false,take() {},snapshot:(...values) => [values.length]});
  assert.deepEqual(parts.snapshot([],[]),[2]);
});
