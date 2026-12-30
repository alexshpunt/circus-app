// The content blocks of an answer that are no text. Run: node --test checks/answer-content.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {load} from './load-modules.mjs';

const createConversation = load('real/conversation');
const {disk,addressOf,withoutGiven} = load('embeds/given');
const render = load('embeds/markup')(load('editor/engine')(true));
const named = load('embeds/named')(render);

const text = value => ({type:'text',text:value});
const PICTURE = {type:'image',data:btoa('pixels'),mimeType:'image/png'};
const SOUND = {type:'audio',data:btoa('beep'),mimeType:'audio/x-wav'};
const LINK = {type:'resource_link',uri:'file:///work/app/50%25%20%28new%29.png',name:'[The] chart'};
const NOTES = {type:'resource',resource:{uri:'shop://notes/today',mimeType:'text/markdown',text:'# Größe'}};

/** update(...) sends an update of the session. text() is the first answer. */
function chat() {
  const conversation = createConversation({folder:'/work/app'});
  let time = Date.parse('2026-01-01T10:00:00Z');
  return {
    update:(sessionUpdate, fields) => conversation.take({time:new Date(time += 1000).toISOString(),direction:'from_agent',
      message:{method:'session/update',params:{update:{sessionUpdate,...fields}}}}),
    text:() => conversation.turns[0].responses[0].text
  };
}
function answer(...content) {
  const {update,text} = chat();
  update('agent_message',{messageId:'a',content});
  return text();
}
/** The places in the drawn answer: [embed, path, words]. */
const decode = html => html.replaceAll('&quot;','"').replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&');
const placesOf = answer => [...render(answer).matchAll(/data-embed="(\w+)" data-path="([^"]*)"(?: data-words="([^"]*)")?/g)].map(([,embed,path,words]) => [embed,decode(path),words]);

test('each block has its place in the text',async () => {
  const written = answer(text('Before'),PICTURE,text('between'),SOUND,LINK,NOTES,text('after')),places = placesOf(written);
  assert.deepEqual(places.map(([embed,path,words]) => [embed,path.replace(/^content:\w+\//,''),words]),
    [['given','Picture.png',undefined],['given','Sound.wav',undefined],['file','/work/app/50% (new).png','The chart'],['given','today.md',undefined]]);
  assert.match(render(written),/Before<\/p>[\s\S]*Picture[\s\S]*between[\s\S]*after<\/p>/);
  const [[,picture],[,sound],,[,notes]] = places;
  assert.equal(await (await disk.load(picture)).blob.text(),'pixels');
  assert.equal((await disk.load(sound)).kind,'sound');
  const {kind,text:words} = await disk.load(notes);
  assert.deepEqual([kind,words],['markdown','# Größe']);
  assert.deepEqual([addressOf(picture),addressOf(notes)],['data:image/png;base64,' + btoa('pixels'),'shop://notes/today']);
});

test('a link looks like the same file named by its path',() => {
  const [byPath] = placesOf('![The chart](</work/app/a b.png>)');
  assert.deepEqual(placesOf(answer({type:'resource_link',uri:'file:///work/app/a%20b.png',name:'The chart'})),[byPath]);
  assert.deepEqual(placesOf(answer({type:'resource_link',uri:'file:///C:/shop/a.png',name:'a.png'})),[['file','C:/shop/a.png','a.png']]);
  assert.deepEqual(named(answer(LINK)).map(({kind,path}) => [kind,path]),[['picture','/work/app/50% (new).png']]);
});

test('a broken letter in a name does not stop the reader',() => {
  assert.equal(placesOf(answer({...LINK,uri:undefined,type:'image',data:btoa('x'),mimeType:'image/png',name:'a\ud800'})).length,1);
});

test('what is in no file is a link or words',() => {
  assert.match(render(answer({type:'resource_link',uri:'https://shop.example/a',name:'Shop'})),/<a href="https:\/\/shop.example\/a"[^>]*>Shop<\/a>/);
  assert.equal(answer({type:'resource_link',uri:'shop://orders/7',name:'Order 7'}).trim(),'Order 7: shop://orders/7');
  assert.equal(answer({type:'image',data:'',mimeType:'image/png'}).trim(),'A picture that the history does not keep');
  assert.equal(answer({type:'later'}).trim(),'[later]');
});

test('the parts of an answer give the same text as the whole, also in a replay',() => {
  const content = [text('Before'),PICTURE,NOTES,text('after')],live = chat();
  for (const part of content) live.update('agent_message_chunk',{messageId:'a',content:part});
  const whole = live.text();
  assert.equal(whole,answer(...content));
  // The agent sends its messages again after a reload.
  const again = chat();
  again.update('agent_message',{messageId:'a',content:structuredClone(content)});
  again.update('replay_complete',{});
  assert.equal(again.text(),whole);
});

test('a text for another program does not name these files',() => {
  assert.equal(withoutGiven('![The chart](<content:1a/a.png>)\n\n![](<content:1a/b.png>) ![Kept](a.png)'),'*The chart*\n\n ![Kept](a.png)');
});
